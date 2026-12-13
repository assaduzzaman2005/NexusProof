# NexusProof | Global Procurement & Financial Forensics Engine

[![Next.js](https://img.shields.io/badge/Next.js-16.4-black?logo=next.js)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python)](https://www.python.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-Proprietary-red)]()

> **NexusProof** is an institutional  forensic verification engine designed to detect tender  manipulation, circular financial transaction cycles, hidden beneficial ownership, and conflict of interest across **6 public and restricted registries**.

---

See the [verification review and test results](PROJECT_REVIEW.md) for the difference between backend analysis and demo matches. The demo uses preset cases when the analysis server is unreachable.

## 🌐 Live Interactive Demo (Zero-Setup Auto-Connect via Kaggle GPU)

You can experience the fully functional **NexusProof** platform directly in your browser—no manual setup or API key pasting required:

👉 **[Launch NexusProof Live App](https://nexus-proof.vercel.app/)**

* The live app automatically proxies all requests through `/api/proxy` to the active **Kaggle GPU** backend (and automatically wakes the GPU server if it is sleeping).
* Every team member, judge, and user can open the link directly from any network without `trycloudflare.com` DNS blocks or manual configuration.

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

---

### 📥 Download Sample Test Document

To test the software, you'll need a PDF or text document. You can download our verified sample audit PDF from the following link:

👉 **[Download the Sample PDF](https://drive.google.com/file/d/10ncuFpnjE0ZJjt_4UHppQsedkWDAbRnr/view?usp=sharing)**

*(You can either upload this PDF into the document intake area or paste raw text from it into the AI reasoning field to test 100% extraction parity, circular transaction ring detection, and automated 3-page infographic PDF dossier generation).*

---

## 🌟 Key Capabilities

* **Deterministic Cross-Registry Audit Engine:** Deterministic rule-based checks spanning 6 simulated and live registries:
  1. `BPPA_EGP` — Public Procurement & e-Tenders
  2. `RJSC_FORM12` — Corporate Ownership & Director Registry
  3. `MOPA_CAG_ACC` — Public Officials & Audit Oversight
  4. `EC_NID_BDRIS` — National ID, Passport & Vital Death Registry
  5. `NBR_ETIN_DLRMS` — Taxpayer Registry & Land Records
  6. `BFIU_IBAS_BANK` — Bank Settlements & Financial Clearing Flows
* **AI Unstructured Report Intake & OCR Parity:** Type or paste messy, unstructured field notes in any language or upload PDF/Scans/CSVs. The system normalizes dates, multi-currency amounts (BDT, USD, EUR, etc.), and extracts entities with 100% parity between text paste and file upload.
* **Human-In-The-Loop (HITL) Decision Governance:** When ambiguous identity matches occur (e.g. 87% fuzzy name similarity without an NID), the system holds judgment until an authorized investigator approves or rejects the candidate. Decisions dynamically update the Knowledge Graph and are permanently stamped in generated briefs.
* **Multilingual Global Interface:** Seamless support for **9 global languages** with authentic vector SVG country flags:
  * 🇧🇩 **বাংলা (Bengali)**
  * 🇬🇧 **English**
  * 🇸🇦 **العربية (Arabic)**
  * 🇪🇸 **Español (Spanish)**
  * 🇫🇷 **Français (French)**
  * 🇩🇪 **Deutsch (German)**
  * 🇮🇳 **हिन्दी (Hindi)**
  * 🇨🇳 **中文 (Chinese)**
  * 🇯🇵 **日本語 (Japanese)**
* **3-Page Visual Brief PDF Generator:** High-density, diagram-driven, jargon-free forensic dossiers with color-coded registry tags, ER diagram visualizations, and official investigator sign-offs.

---

## 🏗️ Architecture Overview

```mermaid
flowchart TD
    User["Investigator / Analyst Console"] --> UI["Next.js 16 Web Dashboard (Port 3000)"]
    UI --> API["FastAPI Backend Service (Port 8000)"]
    
    subgraph Core Engine
        API --> OCR["OCR & NER Pipeline (PyMuPDF + BERT)"]
        API --> Reasoner["AI Report Reasoner & Normalizer"]
        API --> RuleEngine["Deterministic Rule Engine (Graph Analytics)"]
        API --> Hub["6-Registry Connector Hub"]
    end
    
    subgraph Registries
        Hub --> R1["BPPA e-GP Portal"]
        Hub --> R2["RJSC Corporate Registry"]
        Hub --> R3["MoPA GEMS & Audit"]
        Hub --> R4["EC NID & BDRIS"]
        Hub --> R5["NBR e-TIN & Land"]
        Hub --> R6["BFIU & Bank Clearing"]
    end
    
    subgraph Output Dossiers
        RuleEngine --> KG["Interactive ER Knowledge Graph Canvas"]
        RuleEngine --> PDF["3-Page Infographic PDF Dossier Generator"]
        RuleEngine --> DB[(SQLite Audit Trail & Review Queue)]
    end
```

---

## 🚀 Quickstart & Setup

### Prerequisites
* **Python 3.11+**
* **Node.js 18+ & npm**
* **Git**

### 1. Clone & Configure Environment
```bash
git clone <your-repo-url>
cd H__Project

# Copy environment template
cp .env.example .env
```

### 2. Backend Setup
```bash
# Create and activate virtual environment
python -m venv .venv

# Windows:
.\.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# Install Python dependencies
pip install fastapi uvicorn pydantic pymupdf python-multipart networkx scikit-learn rapidocr-onnxruntime

# Start FastAPI server
uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```
API Documentation will be live at `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup
```bash
cd frontend

# Install Node dependencies
npm install

# Start development server
npm run dev
```
The dashboard will be available at `http://localhost:3000`.

---

## 🔒 Security & Privacy

* **Zero-Leak PII Masking:** National ID numbers, tax IDs, and bank account numbers are masked by default across client views and downloaded reports.
* **Cryptographic Tamper-Evident Audit Logging:** Every document verification, database scope change, and human review action is committed to an append-only SQLite audit log with SHA-256 block-hash chaining.

---

## 📄 License
Internal Proprietary & Confidential. All rights reserved.
