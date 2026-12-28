# NexusProof web app

[Overview](../README.md) · [Samples](../demo_test_pdfs/) · [Optional service setup](../docs/backend.md)

## Run locally

Use Node.js 22 or 24 and npm. The default document workflow runs in the browser without a custom backend or Kaggle token.

```sh
git clone https://github.com/assaduzzaman2005/NexusProof.git
cd NexusProof/frontend
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a production build, run `npm run build` followed by `npm start`.

## Reproduce the checks

Run these commands from `frontend`. Use a fresh output directory for each PDF run. The export test uses a local canvas renderer. Install system fonts covering the scripts under test when running outside the browser.

```sh
npm run lint
npx tsx scripts/check-languages.ts
npx tsx scripts/check-reliability.tsx
npx tsx scripts/check-map.tsx
npx tsx scripts/check-audit-files.ts ../demo_test_pdfs ../tmp/report-checks
```

The last command reads the seven fixtures, checks the findings and creates 63 PDFs. It reopens each file to verify the report subject, case ID and page numbers. These tests measure behavior on known inputs. They do not estimate real-world fraud detection accuracy.

## Scan fixtures

Run these checks with Python and PyMuPDF available. Use a new folder for each fixture generation.

```sh
node scripts/assets.mjs
npx tsx scripts/check-clearance.ts
python scripts/make-scan-fixtures.py ../scan-fixtures
npx tsx scripts/check-scans.ts ../scan-fixtures
```

Auto mode selects English and Bengali. Select a scan language explicitly for the other models. Compare OCR output with the page before using a finding. Report language and scan language are separate choices.
