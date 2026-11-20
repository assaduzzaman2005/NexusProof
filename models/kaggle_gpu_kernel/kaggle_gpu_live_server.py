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

import os
import subprocess
import sys
import time
import urllib.request
import re

def install_prerequisites():
    print(">>> [1/4] Checking hardware and installing backend packages...")
    try:
        import torch
        if torch.cuda.is_available():
            print(f"    [GPU DETECTED] {torch.cuda.get_device_name(0)} (CUDA {torch.version.cuda})")
        else:
            print("    [NOTICE] Running on CPU. (Tip: In Kaggle sidebar -> Notebook options -> Accelerator -> Turn on GPU T4)")
    except Exception as e:
        print(f"    Torch check note: {e}")

    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "-r", "requirements.txt"], check=False)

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

def start_backend_and_tunnel():
    print(">>> [3/4] Launching FastAPI backend server on port 8000...")
    backend_proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    time.sleep(3)
    print("    Backend process alive (PID:", backend_proc.pid, ")")

    print(">>> [4/4] Establishing secure public HTTPS tunnel...")
    tunnel_proc = subprocess.Popen(
        ["./cloudflared", "tunnel", "--url", "http://127.0.0.1:8000"],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )

    public_url = None
    for line in iter(tunnel_proc.stdout.readline, ''):
        match = re.search(r"https://[a-zA-Z0-9-]+\.trycloudflare\.com", line)
        if match:
            public_url = match.group(0)
            print("\n" + "=" * 70)
            print(">>> NEXUSPROOF GPU LIVE BACKEND IS READY!")
            print(f">>> PUBLIC API URL: {public_url}")
            print(f">>> Set this in Vercel Environment Variables:")
            print(f"    NEXT_PUBLIC_API_URL = {public_url}")
            print("=" * 70 + "\n")
            break

    try:
        tunnel_proc.wait()
    except KeyboardInterrupt:
        print("\nStopping server and tunnel...")
        backend_proc.terminate()
        tunnel_proc.terminate()

if __name__ == "__main__":
    install_prerequisites()
    download_cloudflared()
    start_backend_and_tunnel()
