# Bangladesh registry integration

**Status — document screening only.** The on-device reader does not call government systems. No live credentials or registry responses were used. The registry filters on the custom backend are not evidence of access.

## Confirm access before implementation

The [BNDA service catalogue](https://bnda.gov.bd/page/eService.jsp) lists the Election Commission NID system and the Registrar General's birth and death registration system as integrated services. It lists e-GP and Porichoy among consumers. This does not give NexusProof access to any of them. The [National e-Service Bus overview](https://bnda.gov.bd/page/service-detail.jsp?name=service-bus) describes managed access through BCC.

1. Have the sponsoring institution contact BNDA at **bnda@bcc.gov.bd** with its use case, data owner, fields required, expected volume, retention and operator roles. Ask whether the institution and hosting location are eligible, and request the official onboarding process.
2. Obtain the approved sandbox contract for each permitted operation. Confirm required identifiers, purpose, credentials, network restrictions, rate limits, response codes, freshness and revocation. Arrange separate access for company registration, tax status, audit objections, credit records and procurement sanctions where appropriate. No public endpoint is assumed.
3. Use provider test identities only in staging. Check matches, mismatches, stale responses, outages, denied requests, duplicate submissions and operator permissions before enabling any production traffic.

## Proposed data flow

- A signed-in authorized reviewer opens an assigned case and explicitly confirms the purpose, provider and fields. A reviewer checks any OCR-derived number against the original before submission.
- A dedicated backend adapter validates case ownership, role, consent or other authority and allowed operation. Use the institution's approved network and secret store. Do not use the generic proxy, public browser configuration or arbitrary user-supplied destinations.
- Send only approved identifiers. Keep document images, raw numbers, and credentials out of analytics and normal application logs. Bind a response to the correct subject, request and case. Record the source, timestamp, expiry, outcome and protected receipt reference with access controls.
- Display registry evidence separately from document assertions. Missing records, unknown codes, unavailable providers, expired replies and conflicting identities require review. A positive ID match alone cannot establish eligibility or authorize a clearance.
- Do not issue or sign a clearance automatically. Keep the existing document workflow available when registry access is disabled.
