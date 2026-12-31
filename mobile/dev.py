"""Start an isolated Django API and Expo Go on a trusted development network."""
import argparse
from contextlib import contextmanager
import ipaddress
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import venv

MOBILE = Path(__file__).resolve().parent
ROOT = MOBILE.parent
PRIVATE = [ipaddress.ip_network(c) for c in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")]


def address(requested):
    if requested == "127.0.0.1":
        return requested
    candidates = sorted({
        info[4][0] for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)
        if any(ipaddress.ip_address(info[4][0]) in block for block in PRIVATE)
    })
    if requested in candidates:
        return requested
    if not requested and len(candidates) == 1:
        return candidates[0]
    if not candidates:
        sys.exit("Connect to private Wi-Fi or use --host 127.0.0.1 for a USB test.")
    sys.exit("Run Start-EthiYo-Mobile.cmd --host IP with the PC's Wi-Fi address from " + ", ".join(candidates))


def prepare(npm):
    if sys.version_info < (3, 12):
        sys.exit("Install Python 3.12 or 3.13.")
    env = ROOT / ".venv"
    python = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not python.is_file():
        venv.create(env, with_pip=True)
    requirements = ROOT / "server/requirements.txt"
    stamp = env / "installed.txt"
    if not stamp.exists() or stamp.read_bytes() != requirements.read_bytes():
        subprocess.run([python, "-m", "pip", "install", "-r", requirements], check=True)
        stamp.write_bytes(requirements.read_bytes())
    lock = MOBILE / "package-lock.json"
    modules = MOBILE / "node_modules"
    marker = modules / ".ethiyo-installed"
    if (not (modules / "expo/package.json").is_file() or not marker.exists()
            or marker.stat().st_mtime < lock.stat().st_mtime):
        subprocess.run([npm, "ci", "--no-audit", "--no-fund"], cwd=MOBILE, check=True)
        marker.touch()
    return python


@contextmanager
def api_server(host, port=8000):
    sys.path.insert(0, str(ROOT / "server"))
    os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
    import django
    from django.conf import settings
    from django.core.management import call_command
    from django.core.servers.basehttp import ThreadedWSGIServer, WSGIRequestHandler
    from django.core.wsgi import get_wsgi_application
    from django.db import connections

    key = secrets.token_urlsafe(32)

    class QuietHandler(WSGIRequestHandler):
        def log_message(self, *args):
            pass

    with tempfile.TemporaryDirectory(prefix="ethiyo-mobile-") as folder:
        settings.ALLOWED_HOSTS = [host]
        settings.DATABASES["default"]["NAME"] = Path(folder) / "session.sqlite3"
        django.setup()
        call_command("migrate", interactive=False, verbosity=0)
        app = get_wsgi_application()

        def ride_only(environ, start_response):
            supplied = environ.get("HTTP_X_ETHIYO_DEV", "")
            if not (environ["PATH_INFO"].startswith("/api/") and supplied.isascii()
                    and secrets.compare_digest(supplied, key)):
                start_response("404 Not Found", [("Content-Length", "0")])
                return [b""]
            return app(environ, start_response)

        with ThreadedWSGIServer((host, port), QuietHandler) as server:
            server.set_app(ride_only)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield dict(EXPO_PUBLIC_API_URL=f"http://{host}:{server.server_port}",
                           EXPO_PUBLIC_DEV_KEY=key)
            finally:
                server.shutdown()
                thread.join()
                connections.close_all()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", help="This PC's private Wi-Fi IPv4 address or 127.0.0.1")
    parser.add_argument("--test", action="store_true", help="Test five riders on loopback without Expo")
    parser.add_argument("--setup", action="store_true", help="Install dependencies without starting a server")
    args = parser.parse_args()
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        sys.exit("Install Node.js with npm first.")
    if args.setup:
        prepare(npm)
        return
    host = "127.0.0.1" if args.test else address(args.host)
    if not args.test and os.environ.get("ETHIYO_PREPARED") != str(ROOT):
        python = prepare(npm)
        sys.exit(subprocess.call([python, __file__, *sys.argv[1:]],
                                 env=dict(os.environ, ETHIYO_PREPARED=str(ROOT))))
    if not args.test:
        print("Private testing only. Expo shares the bundle and the API uses HTTP. Use test data.", flush=True)
    with api_server(host, 0 if args.test else 8000) as session:
        env = dict(os.environ, **session)
        if args.test:
            from io import BytesIO
            from base64 import b64encode
            from PIL import Image
            image = BytesIO()
            Image.new("RGB", (128, 128), "#103A34").save(image, "JPEG")
            env["TEST_JPEG"] = b64encode(image.getvalue()).decode()
            cmd = ["node", "--experimental-strip-types", "tests/integration.mjs"]
        else:
            env["REACT_NATIVE_PACKAGER_HOSTNAME"] = host
            mode = "--localhost" if host == "127.0.0.1" else "--lan"
            cmd = [npm, "run", "start", "--", "--go", mode]
            print("Scan the QR code with Expo Go. Ctrl+C ends this temporary session.", flush=True)
        sys.exit(subprocess.call(cmd, cwd=MOBILE, env=env))


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
