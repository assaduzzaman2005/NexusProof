# Optional services

[Back to NexusProof](../README.md)

Run the API from the repository root in a Python virtual environment. Copy the example environment file locally if needed. Keep credentials out of commits.

```sh
python -m venv .venv
# Windows PowerShell
.venv\Scripts\Activate.ps1
# macOS or Linux
# source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

Open the [local API documentation](http://127.0.0.1:8000/docs). Use only a trusted endpoint when connecting the dashboard. The browser demo runs independently of this service.

## Optional backend

<details>
<summary>Optional: Self-Host Your Own Kaggle GPU Backend</summary>

1. Open a new notebook on [Kaggle](https://www.kaggle.com/code) with **GPU T4** enabled and **Internet ON**, then run:
   ```bash
   !git clone https://github.com/assaduzzaman2005/NexusProof.git
   %cd NexusProof
   !python models/kaggle_gpu_kernel/kaggle_gpu_live_server.py
   ```
2. Copy the printed `https://*.trycloudflare.com` URL and optionally set it in the header **API** modal (or run the frontend locally).

</details>
