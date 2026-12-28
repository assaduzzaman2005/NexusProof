# Technical guide

[Project home](../README.md) · [Interactive documentation](https://nexus-proof.vercel.app/docs) · [Setup and tests](../frontend/README.md)

## Trace a finding through the code

| Area | Where to look |
| --- | --- |
| Document intake and extraction | [PDF and OCR reader](../frontend/src/lib/readEvidence.ts) |
| Rules and source references | [Screening engine](../frontend/src/lib/screen.ts) |
| Interactive investigation | [Relationship map](../frontend/src/components/CaseMap.tsx) · [Case history](../frontend/src/components/Desk.tsx) |
| Export | [PDF engine](../frontend/src/lib/auditPdf.ts) · [Report translations](../frontend/src/lib/reportLocale.ts) |
| Optional services | [FastAPI](../backend/) · [Models](../models/) · [Local setup](backend.md) |
| Evidence limits | [Review notes and test cases](../PROJECT_REVIEW.md) |

## Document boundaries

The [reader](../frontend/src/lib/readEvidence.ts) limits uploads to 32 MiB and PDFs to 150 pages. Split unrelated cases first. Multipage checks need a consistent identifier across pages. Vendor and pension rules recognize supported field labels. An unreadable page or an inconsistent ID can change the result.

[Visual dossier](../frontend/src/components/OfficialDossierModal.tsx) · [QR payload](../frontend/src/lib/qrReportShare.ts) · [Audit PDF generator](../frontend/src/lib/auditPdf.ts)

Review the entire export before sharing it. The QR payload can include a case title, identifiers and selected links. Its encoded data can be read by someone with the link. A compact summary omits details. Use the original report to verify a claim.

## Optional infrastructure

The standalone browser workflow has no dependency on the Python API. See [service setup](backend.md) and the [registry access plan](registry-integration.md) before connecting a deployment to external systems.

| Component | Source |
| --- | --- |
| API routes and permissions | [FastAPI](../backend/main.py) · [Request guard](../frontend/src/lib/requestGuard.ts) |
| Screening and extraction | [Service engine](../backend/engine_service.py) · [OCR and entity recognition](../backend/ml/ocr_ner_pipeline.py) |
| Audit records | [SQLite storage](../backend/database.py) |
| Integration boundary | [Registry connectors](../backend/connectors/registry_connectors.py) |

Keep credentials outside the repository. Confirm the selected endpoints, authentication, retention rules and access controls before processing restricted records.
