# NexusProof verification review

Reviewed against GitHub main at 28636f7. The product is an investigator's workspace for following money, ownership and identity links. It also supports pre-award, pension and collateral review. A flag is a lead for a human reviewer.

## How a decision is produced

- The Next.js workspace accepts evidence or a written account. Its API client uses a configured backend or the same-origin proxy. The proxy can use the TypeScript demo catalog when the upstream service is unavailable.
- In FastAPI, the document service extracts pages, entities and relationships. An identified reference case goes to `analyze_case`. Other documents go to `build_live_document_case`. Model availability and registry coverage matter to the result.
- The graph engine checks directed payments, ownership and identity evidence. The service adds counter-evidence and a clearance summary. A documented reversal can explain a return flow even when an identity link is still unresolved.
- The dashboard, local history, human review, network, timeline and dossier are separate views of the investigation. The four mission choices affect the workflow and output. Selecting a mission alone does not establish that a specialized rule fired.

## Local validation

The standalone graph contained 698 nodes and 405 edges. Its four contract checks returned clean, potential concern, unverified link and potential concern respectively. Only the fourth flagged a true financial cycle. The temporal check found one anomaly.

The Python test used the repository extraction pipeline with anonymous filenames and an isolated SQLite database, followed by case analysis or live document construction. BERT weights were unavailable locally. The pipeline used its alternative extraction path. The second test used the Next.js HTTP proxy with the upstream unavailable. All seven PDF uploads used the same filename.

| Input | Python clearance | Demo | Interpretation |
| --- | --- | --- | --- |
| 01 | Red | Red | Directed financial cycle |
| 02 | Green | Green | Return explained by counter-evidence. Python still reports unresolved links |
| 03 | Amber | Amber | Review needed. No independent syndicate finding established |
| 04 | Green | Green | Clean reference case |
| 05 | Green | Green | Same reference as 04. No separate pension entitlement determination |
| 06 | Red | Red | Temporal vital-status mismatch. Independent double-pledge detection remains unconfirmed |
| 07 | Amber | Amber | Identity review |

## Boundaries and follow-up

The fallback reads searchable PDFs and matches contract IDs to reference scenarios. Two marked demonstration documents also require supporting phrases. This path uses preset evidence and status values. Matching the table does not measure generalization. Registry exclusions in this path change the displayed scope and counts, without recomputing the underlying scenario. Uploaded demo cases are stored in process memory and can disappear on a server restart. Historical uploads may have older labels.

For production evaluation, prioritize independent, labeled examples of collusion, duplicate pledges and genuine reversals. Check evidence provenance and identity holds separately from the clearance color. Confirm live data connections and persistence before relying on exported decisions.

## Reproducing the fallback check

In the frontend directory run `npm ci`. Set `BACKEND_API_URL=http://127.0.0.1:1` for the local dev process only, then run `npm run dev -- --hostname 127.0.0.1 --port 3147`. In another terminal run `node scripts/check-demo.mjs <directory-with-seven-pdfs>` from frontend. The test checks document hashes, cycle flags, clearance colors and three manual inputs.
