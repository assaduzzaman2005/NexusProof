#!/usr/bin/env python3
"""
NexusProof Live Kaggle GPU Backend Server
=========================================
Runs the NexusProof FastAPI backend on a free Kaggle GPU instance (T4 x2 / P100)
and exposes it securely over public HTTPS via Cloudflare Tunnel (Zero setup/free).

Usage inside a Kaggle Notebook (with GPU accelerator turned ON):
1. In Kaggle Notebook, run:
   !python models/kaggle_gpu_kernel/kaggle_gpu_live_server.py
2. Copy the generated https://*.trycloudflare.com URL
3. Paste that URL into Vercel as NEXT_PUBLIC_API_URL!
"""

from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request

def install_prerequisites():
    print(">>> [1/4] Checking hardware and backend packages...")
    try:
        import torch
        if torch.cuda.is_available():
            print(f"    [GPU DETECTED] {torch.cuda.get_device_name(0)} (CUDA {torch.version.cuda})")
        else:
            print("    [NOTICE] Running on CPU.")
    except Exception as e:
        print(f"    Torch check note: {e}")

    required_modules = {
        "fastapi": "fastapi",
        "uvicorn": "uvicorn",
        "fitz": "pymupdf",
        "multipart": "python-multipart",
        "networkx": "networkx",
        "rapidocr_onnxruntime": "rapidocr-onnxruntime",
        "dotenv": "python-dotenv",
        "kaggle": "kaggle",
        "qrcode": "qrcode",
    }
    missing = []
    for mod, pkg in required_modules.items():
        try:
            __import__(mod)
        except ImportError:
            missing.append(pkg)

    if missing:
        print(f"    Installing missing runtime packages: {', '.join(missing)}")
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", *missing], check=False)
    else:
        print("    All required backend packages already present (fast boot).")

def download_cloudflared():
    print(">>> [2/4] Setting up Cloudflare tunnel binary...")
    cloudflared_path = "./cloudflared"
    if not os.path.exists(cloudflared_path):
        url = "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64"
        try:
            urllib.request.urlretrieve(url, cloudflared_path)
            os.chmod(cloudflared_path, 0o777)
            print("    Cloudflared binary installed successfully.")
        except Exception as err:
            print(f"    Failed downloading cloudflared: {err}")
    else:
        print("    Cloudflared already present.")
    return cloudflared_path

def _resolve_kaggle_credentials():
    """Resolve Kaggle token and username from env, .env, ~/.kaggle, or Kaggle Secrets."""
    username = (os.getenv("KAGGLE_USERNAME") or "").strip()
    token = (os.getenv("KAGGLE_API_TOKEN") or os.getenv("KAGGLE_KEY") or "").strip()

    if not token:
        try:
            from kaggle_secrets import UserSecretsClient  # type: ignore

            sec = UserSecretsClient()
            token = (sec.get_secret("KAGGLE_API_TOKEN") or sec.get_secret("KAGGLE_KEY") or "").strip()
            if not username:
                try:
                    username = (sec.get_secret("KAGGLE_USERNAME") or "").strip()
                except Exception:
                    pass
        except Exception:
            pass

    if not token:
        for p in (Path.home() / ".kaggle" / "access_token", Path("/root/.kaggle/access_token")):
            if p.exists():
                token = p.read_text(encoding="utf-8").strip()
                if token:
                    break

    if not token:
        for p in (Path.home() / ".kaggle" / "kaggle.json", Path("/root/.kaggle/kaggle.json")):
            if p.exists():
                try:
                    data = json.loads(p.read_text(encoding="utf-8"))
                    token = str(data.get("key") or "").strip()
                    username = username or str(data.get("username") or "").strip()
                    if token:
                        break
                except Exception:
                    pass

    return (username or "prantobanik"), token


def publish_live_endpoint_to_kaggle(public_url: str) -> bool:
    """Publish the live Cloudflare Tunnel URL to the private Kaggle endpoint dataset."""
    username, token = _resolve_kaggle_credentials()
    if not token:
        print("    [AUTO-SYNC SKIPPED] Set KAGGLE_API_TOKEN in Kaggle Secrets (Add-ons -> Secrets) for zero-paste auto-connect.")
        return False

    os.environ["KAGGLE_USERNAME"] = username
    os.environ["KAGGLE_KEY"] = token
    os.environ["KAGGLE_API_TOKEN"] = token

    dataset_slug = "nexusproof-live-endpoint"
    dataset_ref = (os.getenv("KAGGLE_ENDPOINT_DATASET") or f"{username}/{dataset_slug}").strip()
    if "/" in dataset_ref:
        username, dataset_slug = dataset_ref.split("/", 1)

    tmp_dir = Path(tempfile.mkdtemp(prefix="nexusproof_ep_"))
    try:
        endpoint_payload = {
            "api_url": public_url.rstrip("/"),
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "status": "online",
            "source": "kaggle_gpu_live_server",
        }
        (tmp_dir / "endpoint.json").write_text(
            json.dumps(endpoint_payload, indent=2),
            encoding="utf-8",
        )
        metadata = {
            "title": "NexusProof Live Endpoint",
            "id": f"{username}/{dataset_slug}",
            "licenses": [{"name": "CC0-1.0"}],
        }
        (tmp_dir / "dataset-metadata.json").write_text(
            json.dumps(metadata, indent=2),
            encoding="utf-8",
        )

        from kaggle.api.kaggle_api_extended import KaggleApi

        api = KaggleApi()
        api.authenticate()
        try:
            api.dataset_create_version(
                str(tmp_dir),
                version_notes=f"Auto-published live URL: {public_url}",
                quiet=True,
                delete_old_versions=True,
            )
            print(f"    [AUTO-SYNCED] Live API URL published to Kaggle dataset {username}/{dataset_slug}")
            return True
        except Exception:
            api.dataset_create_new(str(tmp_dir), public=False, quiet=True)
            print(f"    [AUTO-SYNCED] Created private Kaggle endpoint dataset {username}/{dataset_slug}")
            return True
    except Exception as exc:
        print(f"    [AUTO-SYNC NOTE] Could not publish endpoint to Kaggle automatically: {exc}")
        return False
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def _wait_for_local_health(timeout_sec: int = 30) -> bool:
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        try:
            with urllib.request.urlopen("http://127.0.0.1:8000/api/health", timeout=2) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            pass
        time.sleep(1)
    return False


def _launch_backend_process() -> subprocess.Popen:
    proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "backend.main:app",
            "--host",
            "0.0.0.0",
            "--port",
            "8000",
            "--timeout-keep-alive",
            "30",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    _wait_for_local_health(30)
    print(f"    Backend process alive (PID: {proc.pid})")
    return proc


def _wait_for_public_tunnel(public_url: str, min_wait_sec: int = 12, max_wait_sec: int = 45) -> bool:
    """Wait until the new trycloudflare hostname resolves and answers /api/health
    before publishing it to Kaggle so Vercel's DNS resolver does not negative-cache NXDOMAIN.
    """
    time.sleep(min_wait_sec)
    deadline = time.time() + max(1, max_wait_sec - min_wait_sec)
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(f"{public_url}/api/health", timeout=4) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            pass
        time.sleep(3)
    return False


def _launch_tunnel_with_drain(last_url_holder: dict):
    proc = subprocess.Popen(
        ["./cloudflared", "tunnel", "--url", "http://127.0.0.1:8000"],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )

    def drain_stream(stream) -> None:
        if stream is None:
            return
        try:
            for line in iter(stream.readline, ""):
                match = re.search(r"https://[a-zA-Z0-9-]+\.trycloudflare\.com", line)
                if match:
                    public_url = match.group(0)
                    if public_url != last_url_holder.get("url"):
                        last_url_holder["url"] = public_url
                        _wait_for_public_tunnel(public_url)
                        synced = publish_live_endpoint_to_kaggle(public_url)
                        print("\n" + "=" * 70)
                        print(">>> NEXUSPROOF GPU LIVE BACKEND IS READY!")
                        print(f">>> PUBLIC API URL: {public_url}")
                        if synced:
                            print(">>> AUTO-CONNECT ACTIVE: Frontend discovers this URL automatically via Kaggle API.")
                        else:
                            print(">>> Fallback: Paste this URL in Frontend -> API Settings, or add KAGGLE_API_TOKEN to Kaggle Secrets.")
                        print("=" * 70 + "\n")
        except Exception:
            pass
        finally:
            try:
                stream.close()
            except Exception:
                pass

    thread = threading.Thread(target=drain_stream, args=(proc.stdout,), daemon=True)
    thread.start()
    return proc


def start_backend_and_tunnel():
    print(">>> [3/4] Launching FastAPI backend server on port 8000...")
    backend_proc = _launch_backend_process()

    print(">>> [4/4] Establishing secure public HTTPS tunnel...")
    last_url_holder = {"url": None}
    tunnel_proc = _launch_tunnel_with_drain(last_url_holder)

    try:
        while True:
            time.sleep(5)
            if backend_proc.poll() is not None:
                print(f"    [WATCHDOG] FastAPI exited ({backend_proc.returncode}); restarting...")
                backend_proc = _launch_backend_process()
            if tunnel_proc.poll() is not None:
                print(f"    [WATCHDOG] Cloudflared exited ({tunnel_proc.returncode}); restarting...")
                tunnel_proc = _launch_tunnel_with_drain(last_url_holder)
    except KeyboardInterrupt:
        print("\nStopping server and tunnel...")
        backend_proc.terminate()
        tunnel_proc.terminate()

if __name__ == "__main__":
    install_prerequisites()
    download_cloudflared()
    start_backend_and_tunnel()
