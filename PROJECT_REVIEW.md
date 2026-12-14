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

## Interactive maps and printing

Verification opens on the ER diagram when links exist. Case paths isolate related records. Full network fits every filtered relationship on one canvas. Step by step groups up to 36 links at a time. The timeline separates undated evidence from dated events. The relationship number connects the map, step list and printed source excerpt. Directional arrows indicate a reported relationship, not proof of a transfer of the same funds. Released claims remain visible for context. Registry filters apply to connected checks only.

View PDF and Download PDF share an A4 file with findings, possible alternative explanations, review steps, vector diagrams and numbered evidence. Generate samples from frontend with "npx tsx scripts/check-map.tsx <existing-directory> pdf". Browser printing builds an independent report from the complete screening result, regardless of the filter, zoom or tab. Long names are abbreviated on nodes and printed in the legend. Choose A4 or Letter in the print dialog. The default browser report is separate from the legacy registry dossier.

Run `npx tsx scripts/check-map.tsx` from frontend to check evidence mappings, releases and pagination of 110 links. Pass a directory to also render synthetic English and Bengali HTML print fixtures.

## Deployment notes

Local verification needs no login. On shared machines clear history after use. The browser stores recent results locally. The proxy accepts same-origin JSON and multipart requests with size limits. Protected proxy writes and manual kernel launch require HTTPS Basic authentication as operator with a server-only NEXUS_OPERATOR_PASSWORD of at least 20 characters. They remain disabled when unconfigured. This is one operator role. Institutional SSO and per-user access policies still require integration. Direct custom API connections require their own authorization. Keep registry data behind an authenticated backend. KAGGLE_API_TOKEN is optional and must be supplied server-side for endpoint discovery.

## Reliability checks

Run `npx tsx scripts/check-reliability.tsx` from frontend. The suite builds 40 variations each of three structured cases and three negative controls, and separately checks conflicting transaction IDs, unreadable pages, OCR, malformed data and matching report warnings. They are synthetic regression tests. Real-world accuracy requires independently labelled documents representative of actual use.

A recognized payment table can include transaction_id, from, to, amount, currency, date and status. Conflicting rows for one transaction ID are withheld together. Repeated identical IDs count once. Bid tables check IP, device and owner independently within the tender. Use stable, unique identifiers. The source review panel lists affected pages, table rows processed, exclusions and unresolved rows. Counts only cover recognized table input. Unstructured text and OCR always require comparison with the source. Positive flags remain visible even when the evidence is partial. The app cannot establish that a source is authentic, that all transactions are present, or that a matching pattern proves fraud.

The default browser reader and local screening logic do not use Kaggle. No token is needed for these checks. Custom APIs may apply different rules.

Forensic audit is the primary workflow. The browser keeps the latest 20 local checks. Search the collapsed history by name or part of the generated DOC identifier. Comments and completion status for local cases stay in this browser and are excluded from the evidence PDF. Registry cases retain their separate status controls.

## Report languages

One selector controls the on-screen relationship map, audit PDF and print layout. The [sample cases](README.md#seven-sample-cases) can be exported in all nine languages. Source names and quoted evidence keep their original wording. The offline export suite uses the sample PDFs and creates one report per case and language in a new directory.
