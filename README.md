[![NexusProof — Follow the money. Check the evidence. Three transfers return to the first company.](docs/media/case-path.svg)](https://nexus-proof.vercel.app/)

<p align="center">
  <strong><a href="https://nexus-proof.vercel.app/">Launch NexusProof ↗</a></strong>　·　
  <a href="https://nexus-proof.vercel.app/docs">Live docs</a>　·　
  <a href="#walkthrough">Watch demo</a>　·　
  <a href="demo_test_pdfs/">Sample files</a>　·　
  <a href="https://github.com/assaduzzaman2005/NexusProof/releases/latest">Latest release</a>
</p>

# NexusProof

NexusProof helps auditors, procurement officers and bank reviewers trace payments, compare bids and check collateral claims. Follow a numbered connection back to the **page, date and quoted evidence** behind it.

## Walkthrough

[![Case 01 in NexusProof, from file selection through the Money Loops filter to a visual dossier](docs/media/investigation.webp)](https://github.com/assaduzzaman2005/NexusProof/releases/download/v0.1.0/nexusproof-demo.mp4)

[Watch the 60-second demo](https://github.com/assaduzzaman2005/NexusProof/releases/download/v0.1.0/nexusproof-demo.mp4) · [Open the full-size map](docs/media/case-01.webp) · [Run this case](demo_test_pdfs/01_Forensic_Audit_Circular_Money_Loop_Case4.pdf)

## When does a payment loop deserve review?

Run these two files in **Forensic audit**. In both cases, money returns to its starting point. The supporting records change what you should investigate.

| [01 · Circular payments ↗](demo_test_pdfs/01_Forensic_Audit_Circular_Money_Loop_Case4.pdf) | [02 · Goods return ↗](demo_test_pdfs/02_Forensic_Audit_Benign_Refund_Loop_No_Fraud.pdf) |
| :--- | :--- |
| **06 → 07 → 08 → 06** | **Buyer → Supplier → Buyer** |
| Three transfers close a loop. Two bidders also share an IP address. | A reversal and a credit note explain why the payment returned. |
| **Review required** · Check ownership and the purpose of each transfer. | **Insufficient evidence** · Confirm the refund independently. |

[Download all seven PDFs](https://github.com/assaduzzaman2005/NexusProof/releases/download/v0.1.0/NexusProof-demo-cases.zip)　·　[Case guide and expected findings](demo_test_pdfs/README.md)　·　[বাংলায় পরীক্ষা](demo_test_pdfs/README.md#বাংলায়-পরীক্ষা)

1. **Upload** a sample document and select **Run verification**. For a scan, choose the document language.
2. **Trace** the arrows in **ER diagram**. Select a connection to inspect its source. Use **Timeline** to check dates.
3. **Report** in the reviewer’s language. Choose **Report and map language**, inspect **View PDF**, then **Download PDF**.

## Four review workflows

| Workflow | Question to investigate | Try it |
| --- | --- | --- |
| Forensic audit | Did a payment return to the sender, and why? | Cases 01–02 |
| Pre-award check | Are bidders connected? Do vendor identifiers agree? | Cases 03–04 |
| Pension & NOC | Do identity and service records agree across pages? | Case 05 |
| Subsidy & collateral | Does one parcel back multiple claims? Do the dates conflict? | Case 06 |

**বাংলা · English · العربية · Español · Français · Deutsch · हिन्दी · 简体中文 · 日本語**

Select from nine scan languages. Automatic OCR uses English and Bengali. Original names, identifiers and evidence excerpts stay in the source language. Check uncertain readings against the document.

> [!IMPORTANT]
> A flag is a lead for human review. Even consistent documents require independent registry confirmation before official clearance. Keep reports, QR codes and sharing links private when they contain sensitive information.

## Run locally

Use Node.js 22 or 24 and npm. The browser workflow runs without a Kaggle token or Python service.

```sh
git clone https://github.com/assaduzzaman2005/NexusProof.git
cd NexusProof/frontend
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Recent cases can remain in the browser. Review your data flow before enabling an external API.

## Explore the repository

| Goal | Start here |
| --- | --- |
| Understand the pipeline | [Source map](docs/README.md) · [Graph rules](frontend/src/lib/screen.ts) · [Interactive map](frontend/src/components/CaseMap.tsx) |
| Reproduce the checks | [Test commands](frontend/README.md) · [Verification notes](PROJECT_REVIEW.md) · [Sample cases](demo_test_pdfs/) |
| Configure services | [Python API](docs/backend.md) · [Registry integration](docs/registry-integration.md) |
| Review changes | [Release notes](CHANGELOG.md) · [Report a security concern](SECURITY.md) |

## License

Internal Proprietary & Confidential. All rights reserved.
