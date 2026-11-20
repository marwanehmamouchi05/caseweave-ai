# Submission audit evidence

November 20, 2026. The screenshots show the production build with fictional inputs. The live checks used a separate configured localhost origin and the same application source.

- [Desktop reconciliation](desktop-investigation.png) · [Phone first visit](phone-first-visit.png) · [Disclosure preview](desktop-disclosure.png)
- [Layout and detector checks](layout.json) · [New mixed-import verification](mixed-import.json)
- [Live on-device run](live-local.json) · [Live cloud routing](live-cloud.json)
- [Two-million-record CSV run](large-csv.json)

The CSV run used Chrome's origin-private test file handle. It checked exact totals and repeats, the first and last source lines, cancellation and zero external network requests. The recorded speed is specific to this device and generated data. The live inference checks used the six fictional records and public prompts. [Final audit](../../FINAL_REPORT.md#november-20-submission-audit)
