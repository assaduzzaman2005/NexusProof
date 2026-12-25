[![NexusProof · Follow the money. Check the evidence.](docs/media/nexusproof.png)](https://nexus-proof.vercel.app/)

<p align="center">
  <strong><a href="https://nexus-proof.vercel.app/">Open NexusProof</a></strong> &nbsp; · &nbsp;
  <strong><a href="#demo">Watch the 60-second demo</a></strong> &nbsp; · &nbsp;
  <a href="#seven-sample-cases">Sample PDFs</a> &nbsp; · &nbsp;
  <a href="PROJECT_REVIEW.md">Verification notes</a>
</p>

# NexusProof

NexusProof traces payments, compares bidder identifiers and checks for multiple claims against the same asset. Each numbered connection leads to a source page and excerpt. Use these links to decide what to investigate next.

> **A circular path alone does not establish fraud.** Compare the first two examples below. A documented refund can also return money to its starting point.

## Seven sample cases

1. Pick a PDF below. On GitHub, use **Download raw file** to save it.
2. Open [Verify](https://nexus-proof.vercel.app/), choose **Upload file** and select **Run verification**.
3. Choose a finding to read its evidence. Use **ER diagram** to inspect the arrows and **Timeline** to check dates.
4. Choose **Report and map language**. Select **View PDF** to inspect every page, then **Download PDF**.

| Case | Sample PDF | What to check |
| --- | --- | --- |
| 01 | [Circular payments](demo_test_pdfs/01_Forensic_Audit_Circular_Money_Loop_Case4.pdf) | Three payments close a loop. Two parties also share a bid attribute. |
| 02 | [Goods return](demo_test_pdfs/02_Forensic_Audit_Benign_Refund_Loop_No_Fraud.pdf) | A reversal and a credit note support a refund. Verify the sender independently. |
| 03 | [Competing bidders](demo_test_pdfs/03_Pre_Award_1Min_Syndicate_Dormant_Shell_Alert.pdf) | A shared submission address calls for a review of ownership and agents. |
| 04 | [Vendor screening](demo_test_pdfs/04_Pre_Award_1Min_Clean_Vendor_Green_NOC.pdf) | Document checks consistent. Verify registration, ownership, sanctions and credit records before clearance. |
| 05 | [Pension review](demo_test_pdfs/05_Pension_PRL_1Min_NOC_Clean_Officer.pdf) | Document checks consistent. Confirm identity, vital status, service and audit records before issuing an NOC. |
| 06 | [Collateral and dates](demo_test_pdfs/06_Subsidy_Collateral_Double_Pledge_and_Deceased_Signatory.pdf) | One parcel has multiple reported claims. A filing follows a recorded death. |
| 07 | [Identity check](demo_test_pdfs/07_Human_Review_Fuzzy_Name_87pct_Missing_NID_Hold.pdf) | A missing identifier requires human review. Keep the names separate. |

**Document checks consistent** means four checks agree within a digital record with supported field labels. The reader compares identifiers and looks for explicit outcomes. It does not query registries, authenticate the issuer, confirm freshness or issue a clearance. OCR, incomplete evidence, conflicting records and multiple subjects require further review. The relationship map only shows extracted links.

**নথিতে তথ্য মিলেছে** মানে ডিজিটাল নথিতে চারটি যাচাইয়ের তথ্য মিলেছে। এটি সরকারি ছাড়পত্র নয়। রেজিস্ট্রিতে পরিচয়, তারিখ ও বর্তমান অবস্থা স্বাধীনভাবে নিশ্চিত করতে হবে।

## Demo

[![Animated walkthrough of the seven cases from upload to export](docs/media/walkthrough.gif)](docs/media/nexusproof-demo.mp4)

[Open the full video](docs/media/nexusproof-demo.mp4) · MP4 · 720p · English captions. The video walks through the seven report excerpts in order and shows how to change the export language.

## One language for the report and map

**বাংলা · English · العربية · Español · Français · Deutsch · हिन्दी · 中文 · 日本語**

The language selector updates the document report, diagram labels, review instructions, print layout and PDF. Original names, IDs, references and quoted evidence stay in the source language. OCR for scanned documents currently covers Bengali and English. Output language support does not imply equal extraction accuracy across languages.

<details>
<summary><strong>বাংলায় পরীক্ষা করার ধাপ</strong></summary>

উপরের তালিকা থেকে প্রথম ও দ্বিতীয় PDF ডাউনলোড করুন। [NexusProof](https://nexus-proof.vercel.app/) খুলে বাংলা নির্বাচন করুন। একটি করে নথি আপলোড করে **যাচাই শুরু করুন** চাপুন। প্রথম নথির চক্রাকার লেনদেনের সঙ্গে দ্বিতীয় নথির ফেরত লেনদেন মিলিয়ে দেখুন। **রিপোর্ট ও চিত্রের ভাষা** থেকে ভাষা বেছে **PDF দেখুন** চাপুন। সূত্রের নম্বর ধরে মূল নথির সঙ্গে লেনদেন মিলিয়ে নিন।

</details>

## Run locally

Use Node.js 22 or 24 and npm. The default document workflow runs in the browser without a custom backend or Kaggle token.

```sh
git clone https://github.com/assaduzzaman2005/NexusProof.git
cd NexusProof/frontend
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a production build, run `npm run build` followed by `npm start`.

### Reproduce the checks

Run these commands from `frontend`. Use a fresh output directory for each PDF run. The export test uses a local canvas renderer. Install system fonts covering the scripts under test when running outside the browser.

```sh
npm run lint
npx tsx scripts/check-languages.ts
npx tsx scripts/check-reliability.tsx
npx tsx scripts/check-map.tsx
npx tsx scripts/check-audit-files.ts ../demo_test_pdfs ../tmp/report-checks
```

The last command reads the seven fixtures, checks the findings and creates 63 PDFs. It reopens each file to verify the report subject, case ID and page numbers. These tests measure behavior on known inputs. They do not estimate real-world fraud detection accuracy.

## Repository guide

| Area | Where to look |
| --- | --- |
| Document intake and extraction | [PDF and OCR reader](frontend/src/lib/readEvidence.ts) |
| Rules and source references | [Screening engine](frontend/src/lib/screen.ts) |
| Interactive investigation | [Relationship map](frontend/src/components/CaseMap.tsx) · [Case history](frontend/src/components/Desk.tsx) |
| Export | [PDF engine](frontend/src/lib/auditPdf.ts) · [Report translations](frontend/src/lib/reportLocale.ts) |
| Optional services | [FastAPI](backend/) · [Models](models/) · [Local setup](docs/backend.md) |
| Evidence limits | [Review notes and test cases](PROJECT_REVIEW.md) |

### Data handling

The browser keeps up to 20 recent checks. Comments and local completion status stay in that browser. Configuring an external API changes where documents are processed. Review source excerpts for personal information before sharing an export. The optional registry dossier is separate from the browser document report.

## License

Internal Proprietary & Confidential. All rights reserved.

## Multilingual document checks

Vendor and pension checks support common labels in English, বাংলা, العربية, Español, Français, Deutsch, हिन्दी, 简体中文 and 日本語. Choose the scan language after selecting a PDF or image. Models load from this site on demand. OCR results require visual confirmation. Multipage evidence needs a consistent vendor registration or tax number, officer ID or national ID across pages. Separate unrelated dossiers first. Reports cite matching pages. This is field matching, not unrestricted translation of every narrative.

[Bangladesh registry integration and access plan](docs/registry-integration.md)

From the frontend directory after installing dependencies, run these checks with Python and PyMuPDF available. Use a new folder for each fixture generation.

```sh
node scripts/assets.mjs
npx tsx scripts/check-clearance.ts
python scripts/make-scan-fixtures.py ../scan-fixtures
npx tsx scripts/check-scans.ts ../scan-fixtures
```

## System Architecture, AI Pipeline & Governance Controls

- **Domain Problem & Solution:** Public procurement and financial oversight require tracing multi-hop circular money loops, shared bidder infrastructure (IP/device/address), double-pledged collateral, and post-mortem signatory conflicts across fragmented registries—without making automated guilt accusations. NexusProof pairs deterministic graph screening with source-page citations and human-in-the-loop (HITL) review.
- **System Architecture:** Next.js 16 (App Router + ReactFlow ER Diagram + PDF.js/Tesseract.js client intake) communicating over a same-origin guarded proxy (`/api/proxy/[...path]`) with a FastAPI + SQLite (WAL mode) forensic backend (`backend/main.py`).
- **AI & Forensic Pipeline:** Hybrid OCR + BERT/NER entity extraction (`backend/ocr_ner_service.py`, `backend/ml/ocr_ner_pipeline.py`) paired with deterministic rule-based cycle, syndicate, pledge, and vital-status verification (`frontend/src/lib/screen.ts`, `backend/engine_service.py`) and 9-language A4 PDF dossier export.
- **Governance, Security & Auditability:**
  - **Tamper-Evident Audit Chain:** Every review, unmask, and upload event is appended to a SHA-256 hash-chained SQLite log serialized via `BEGIN IMMEDIATE` + thread lock (`backend/database.py`, verifiable via `/api/security/verify-seal`).
  - **Four-Eyes PII Protection:** Sensitive identifiers (NID, e-TIN, BIN) remain masked by default; unmasking requires an explicit warrant reference and supervisor approval ID.
  - **Proxy & Header Hardening:** Same-origin enforcement, `timingSafeEqual` Basic operator auth for protected writes, body-size caps (`frontend/src/lib/requestGuard.ts`), strict CORS, security headers, and env-configured HMAC seal secrets (`NEXUSPROOF_SEAL_SECRET`).
  - **Backend Setup:** `pip install -r requirements.txt && uvicorn backend.main:app --host 127.0.0.1 --port 8000` (health check at `/health` and `/api/health`).
