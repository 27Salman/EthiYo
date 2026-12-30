"""Run EthiYo from an extracted folder with Python 3.12 or 3.13."""

from pathlib import Path
import os
import shutil
import subprocess
import sys
import venv

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
if sys.version_info < (3, 12):
    sys.exit("Use Python 3.12 or 3.13 to run EthiYo.")
if not {"--test", "--admin"}.intersection(sys.argv) and (
    "--build" in sys.argv or not (ROOT / "web/out/index.html").is_file()
):
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        sys.exit("Install Node.js 22.12+ or 24 with npm and restart Antigravity.")
    print("Building the Next.js frontend locally...", flush=True)
    for args in (["ci", "--no-audit", "--no-fund"], ["run", "build"]):
        subprocess.run([npm, *args], cwd=ROOT / "web", check=True)

env = ROOT / ".venv"
python = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
if not python.exists():
    print("Setting up a local Python environment...", flush=True)
    venv.create(env, with_pip=True)


def run(*args):
    subprocess.run([str(python), *args], check=True, cwd=ROOT / "server")


stamp = env / "installed.txt"
deps = (ROOT / "server" / "requirements.txt").read_text()
if not stamp.exists() or stamp.read_text() != deps:
    run("-m", "pip", "install", "-r", "requirements.txt")
    stamp.write_text(deps)
run("manage.py", "migrate", "--noinput")
if "--test" in sys.argv:
    run("manage.py", "test")
elif "--admin" in sys.argv:
    run("manage.py", "createsuperuser")
else:
    print("Open http://localhost:8000 in Chrome. Press Ctrl+C to stop.", flush=True)
    try:
        run("manage.py", "runserver", "127.0.0.1:8000", "--noreload")
    except KeyboardInterrupt:
        pass
