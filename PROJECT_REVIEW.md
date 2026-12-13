# NexusProof verification review

Verify opens first. Drop a file or paste evidence, then run verification. Select a finding to inspect the supporting text. Use the graph controls for zoom and fit. The wheel scrolls the page. Dashboard filters the browser's recent checks.

## Evidence and limits

The default browser flow uses PDF.js, English and Bengali Tesseract OCR for images and pages containing fewer than ten non-space characters, and a shared TypeScript screening engine. English pasted text up to 50,000 characters also supports local NLP term extraction. The proxy reads text PDFs and uses the same screening rules. The optional custom API and legacy registry views can behave differently.

Use consistent identifiers throughout a document. For best results use CSV, TSV or spreadsheet rows with these headings.

- Payment cycles use from, to, amount, date and status. Use ISO dates where available.
- Bidder overlap uses bidder, tender and ip, device or owner. Shared infrastructure can be legitimate.
- Pledges use asset, bank, status and date. Include releases and use stable parcel identifiers.

The engine also reads selected English and Bengali prose and simple space-separated tables. Merged columns, mixed scans, handwriting, aliases, ambiguous dates and missing records can cause errors. The browser limits files to 32 MB and PDFs to 150 pages. Screening caps include 600 links and 60 findings. Review the original documents before any decision. A cycle alone cannot establish fraud. An empty result provides no clearance.

## Reproduction

From frontend run npm ci and npm run dev -- -p 3147. In another terminal from frontend run node scripts/check-demo.mjs. This checks 23 text cases and eight generated PDFs. Supply a local directory containing the seven numbered reference PDFs as the final argument to include them. The script targets localhost. Run npm run lint and npm run build separately.

The seven reference checks covered a payment loop, a documented refund, shared bidding details, two cases without supported signals, simultaneous pledges with a signatory issue, and ambiguous identity. These fixtures measure regression coverage only.
