"""Run a disposable, code-protected phone test via the installed ngrok agent."""

import base64
import io
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import tempfile
import threading
import time
from datetime import datetime
from urllib.request import ProxyHandler, build_opener
from urllib.error import URLError

import qrcode
from django.conf import settings
from django.core.management import call_command
from django.core.wsgi import get_wsgi_application
from django.db import connections
from waitress import create_server

ROOT = Path(__file__).resolve().parents[1]
CARD = ROOT / ".venv" / "phone-test.html"
PORT = 8173
UPSTREAM = f"http://127.0.0.1:{PORT}"


def agent_binary():
    exe = shutil.which("ngrok.exe" if os.name == "nt" else "ngrok")
    if not exe and (wrapper := shutil.which("ngrok.cmd")):
        exe = Path(wrapper).parent / "node_modules/ngrok/bin/ngrok.exe"
    if not exe or not Path(exe).is_file():
        raise SystemExit("Install and configure the ngrok agent first.")
    return exe


def endpoint(agent, name):
    local = build_opener(ProxyHandler({}))
    for _ in range(60):
        if agent.poll() is not None:
            raise RuntimeError("ngrok stopped. Check its configuration and account limits.")
        try:
            with local.open("http://127.0.0.1:4040/api/endpoints", timeout=1) as r:
                endpoints = json.load(r)["endpoints"]
        except (URLError, TimeoutError):
            endpoints = []
        for e in endpoints:
            if e["name"] != name:
                continue
            if e["upstream"]["url"].rstrip("/") != UPSTREAM or e.get("inspect"):
                raise RuntimeError("Unexpected tunnel configuration.")
            url = e["url"].rstrip("/")
            if not re.fullmatch(r"https://[a-z0-9.-]+", url):
                raise RuntimeError("Expected an HTTPS endpoint.")
            return url
        time.sleep(0.5)
    raise RuntimeError("No matching endpoint on the local ngrok API at port 4040.")


def write_card(url):
    # The QR contains only the site address. Keep the separate code off the URL.
    buf = io.BytesIO()
    qrcode.make(url).save(buf, format="PNG")
    image = base64.b64encode(buf.getvalue()).decode()
    code = " ".join(settings.PHONE_CODE[i:i + 4] for i in range(0, 12, 4))
    end = datetime.fromtimestamp(settings.PHONE_END).astimezone().strftime("%H:%M %Z")
    CARD.write_text(f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>EthiYo · Connect your phones</title>
<style>
body{{font:16px/1.5 system-ui;color:#123d35;background:#eff5ee;text-align:center;margin:3vh auto;padding:12px}}
main{{background:white;max-width:480px;margin:auto;border-radius:24px;padding:20px 24px}}
h1{{font-size:24px;margin:6px 0}}p{{margin:8px 0}}a{{color:#165f52;overflow-wrap:anywhere}}
img{{display:block;margin:auto;width:min(240px,100%)}}
strong{{display:block;font:700 28px monospace;letter-spacing:1px;background:#e5ffbf;padding:12px;border-radius:12px;margin:10px 0}}
</style><main><b>EthiYo · Private phone test</b>
<h1>Scan on both phones</h1>
<img alt="Phone test URL" src="data:image/png;base64,{image}">
<a href="{url}" rel="noreferrer">{url}</a>
<p>Enter this test access code on each device.</p><strong>{code}</strong>
<p>On phone 1, choose <b>New ride</b>. On phone 2, use <b>Join ride</b> with the host’s eight-character ride code.</p>
<p>Choose <b>Share my location</b> on both phones while parked. Keep the tabs visible and the laptop online.</p>
<small>Ends at {end} on the laptop clock. Keep this card private.</small></main></html>""", encoding="utf-8")


def run(folder):
    os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
    if not (settings.WEB / "index.html").is_file():
        raise SystemExit("Build the client with npm run build in web first.")
    settings.DATABASES["default"]["NAME"] = Path(folder) / "phone.sqlite3"
    settings.ROOT_URLCONF = "config.phone_urls"
    settings.ALLOWED_HOSTS = []
    settings.CSRF_COOKIE_SECURE = settings.SESSION_COOKIE_SECURE = True
    settings.MIDDLEWARE = [*settings.MIDDLEWARE, "config.phone.phone_gate"]
    settings.PHONE_CODE = f"{secrets.randbelow(10**12):012d}"
    settings.PHONE_SESSION = secrets.token_urlsafe(32)
    settings.PHONE_END = time.time() + 7200
    app = get_wsgi_application()
    call_command("migrate", interactive=False, verbosity=0)
    connections.close_all()
    server = create_server(
        app, host="127.0.0.1", port=PORT, trusted_proxy="127.0.0.1",
        trusted_proxy_headers={"x-forwarded-proto"}, max_request_body_size=2_500_000,
    )
    name = "ethiyo-" + secrets.token_hex(5)
    with subprocess.Popen(
        [agent_binary(), "http", UPSTREAM, "--inspect=false", "--name=" + name],
        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
    ) as agent:
        try:
            url = endpoint(agent, name)
            settings.ALLOWED_HOSTS = [url.removeprefix("https://")]
            worker = threading.Thread(target=server.run, daemon=True)
            worker.start()
            write_card(url)
            print(f"{url} is ready. Open {CARD} for the test code.", flush=True)
            print("Press Ctrl+C or remove the card to stop early.", flush=True)
            while CARD.exists() and time.time() < settings.PHONE_END:
                if agent.poll() is not None or not worker.is_alive():
                    raise RuntimeError("The tunnel or server stopped.")
                time.sleep(1)
        finally:
            settings.PHONE_END = 0
            if agent.poll() is None:
                agent.terminate()
                agent.wait(timeout=10)
            server.task_dispatcher.shutdown()
            server.close()
            CARD.unlink(missing_ok=True)


if __name__ == "__main__":
    try:
        with tempfile.TemporaryDirectory(prefix="ethiyo-phone-") as folder:
            run(folder)
    except KeyboardInterrupt:
        pass
