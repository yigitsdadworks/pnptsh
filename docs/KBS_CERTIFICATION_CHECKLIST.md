# Law 1774 KBS / JBS Authority Certification & Go-Live Readiness Checklist

> **Certification Boundary Statement:** Panoptesh implements WSDL-aligned SOAP 1.2 request dialects (`EGM_KBS_SOAP` for `kbs.egm.gov.tr` and `JANDARMA_JBS_SOAP` for `jbs.jandarma.gov.tr`), strict XML escaping, TCKN/Passport validation, and 120-minute statutory escalation alerting. **Live authority certification against Emniyet Genel Müdürlüğü (EGM) and Jandarma Genel Komutanlığı production/sandbox endpoints requires property-specific credentials, static egress IP whitelisting, and official authority sign-off per facility.** No live authority certification is claimed until every gate below is signed off for the target property.

---

## 1. Authority Jurisdiction & Endpoint Mapping

| Dialect | Authority | Production Endpoint | SOAP Namespace | Operation |
| --- | --- | --- | --- | --- |
| `EGM_KBS_SOAP` | Emniyet Genel Müdürlüğü (Polis) | `https://kbs.egm.gov.tr/KBS_Tesis_Servis/BildirimServis.asmx` | `https://kbs.egm.gov.tr/KBS_Tesis_Servis` | `MusteriBildirim` |
| `JANDARMA_JBS_SOAP` | Jandarma Genel Komutanlığı | `https://jbs.jandarma.gov.tr/JBS_Tesis_Servis/KonaklamaServis.asmx` | `https://jbs.jandarma.gov.tr/JBS_Tesis_Servis` | `KonaklamaBildirim` |

- [ ] Confirm municipal/rural jurisdiction of the property (EGM Polis vs. Jandarma; hybrid campuses must configure per building block).
- [ ] Download the latest official WSDL from the assigned authority portal and diff element names, SOAPAction headers, and fault codes against `packages/contracts/src/kbs-statutory.ts` (`KBS_DIALECT_PROFILES`).

---

## 2. Static Egress IP Whitelisting & TLS Verification

- [ ] Provision a dedicated static public IPv4 egress address for the property's primary WAN fiber router AND secondary 4G/LTE failover modem.
- [ ] Submit both static IPv4 addresses to EGM KBS / Jandarma JBS via the facility's authorized representative (`Tesis Yetkilisi`).
- [ ] Verify outbound HTTPS (TCP 443) reachability and server TLS certificate chain validation from the edge gateway to `kbs.egm.gov.tr` / `jbs.jandarma.gov.tr` (no TLS verification bypass).
- [ ] Confirm `AbortSignal.timeout` (`DEFAULT_KBS_SOAP_TIMEOUT_MS = 15000` ms) is tuned for both primary WAN and 4G failover routes.

---

## 3. Facility Credential Onboarding (`system_integration_credential`)

- [ ] Obtain official `TesisKodu` (Facility Code), `KullaniciTCKN` (Registered Operator TCKN), and `Sifre` (Web Service Password) from the authority portal.
- [ ] Store credentials encrypted in `public.system_integration_credential` (never hardcoded in source or committed to git).
- [ ] Verify that `system_integration_credential.facility_code` takes precedence over campus/building fallback codes.
- [ ] Confirm password rotation schedule and alert owner for credential expiration.

---

## 4. Mandatory Authority Sandbox / Pilot Test-Case Sign-Off

Before enabling live guest cutover, execute and archive signed request/response XML transcripts for all 6 scenarios against the authority's test/pilot environment:

- [ ] **TC-01 — Turkish Citizen Check-In (`GIRIS`)**: Valid 11-digit TCKN, `Uyruk=TUR`, `KimlikTuru=TC_KIMLIK_KARTI`, `<ResultCode>0</ResultCode>` ACK received and persisted to `integration_transactional_outbox.provider_ack_ref`.
- [ ] **TC-02 — Foreign Guest Check-In (`GIRIS`)**: Valid passport number, 3-letter ISO-3166-1 alpha-3 nationality (e.g., `DEU`, `GBR`), `KimlikTuru=YABANCI_PASAPORT`, `<ResultCode>0</ResultCode>` ACK persisted.
- [ ] **TC-03 — Primary + Companion / Minor Check-In (`GIRIS`)**: Multi-occupant `<Konaklayanlar>` block containing primary adult + companion/minor guest with parent linkage.
- [ ] **TC-04 — Room Change (`ODA_DEGISIKLIGI`)**: Occupied stay moved from Room A to Room B; authority reflects updated room number without duplicate active stay.
- [ ] **TC-05 — Check-Out (`CIKIS`)**: Departure timestamp transmitted and acknowledged; guest removed from active facility roster.
- [ ] **TC-06 — Authority Outage & Non-Blocking Night Audit Verification**: Simulate unreachable authority endpoint -> outbox row transitions to `DEAD_LETTER` / `UNCERTAIN_DELIVERY`, P1 120-minute statutory escalation alert fires, and Night Audit pre-check surfaces `KBS_DELIVERY_FAILURES` with `severity: 'WARNING_REQUIRES_COMPLIANCE_ACK'` while allowing daily financial rollover with a tamper-evident `KBS_COMPLIANCE_ESCALATION` record in `public.audit_trail_events`.

---

## 5. Sign-Off Record (Completed Per Property)

| Role | Full Name | Date | Signature / Reference |
| --- | --- | --- | --- |
| Property General Manager / Tesis Yetkilisi | ________________________ | ____-__-__ | ________________________ |
| Front Office & Compliance Lead | ________________________ | ____-__-__ | ________________________ |
| Panoptesh Deployment Engineer | ________________________ | ____-__-__ | ________________________ |
