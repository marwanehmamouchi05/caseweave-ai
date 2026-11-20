# CaseWeave implementation boundaries

Preserve existing work. Do not publish repositories, deploy, upload videos or submit to Devpost without explicit owner authorization. Keep the Firebase project on free Spark; do not activate billing or paid services without authorization.

Use Context7 MCP for current library, SDK, API and CLI documentation. Start with resolve-library-id unless an exact Context7 ID was supplied, then query-docs for a specific concept. Do not substitute remembered Firebase APIs or direct Gemini/Chrome generation for Firebase AI Logic.

Confidential source content must use ONLY_ON_DEVICE and never fall back to cloud. Generic hybrid prompts are fixed and allowlisted. Cloud assistance requires review and authorization for the exact minimized payload and case revision. Never log source content, tokens or credentials. .env.local is private. Production builds must pass the debug-token scan.

Do not claim real inference, model execution, offline AI, security certification or test success without executed evidence. Documentary leads, deterministic calculations, AI interpretations and human verification remain distinct. No automatic legal or employment decisions.

## Mandatory training-data validation — owner instruction

Before any model training run, validate the actual dataset and labels, including contextual contradictions introduced by distractors, exceptions, dates, modality, multilingual wording and evidence references. Check file integrity, train/development/test separation, and positive plus negative examples. Save the checks and a small smoke-run result tied to the exact data hashes before starting a long run. Failed, missing or inconclusive checks must block the run; do not substitute a warning or training loss for validation. Preserve previous datasets/checkpoints and never overwrite evaluation labels to improve a score. A post-training discovery of defective labels invalidates acceptance claims and requires disclosure and quarantine. Do not claim a code-enforced gate exists until it is implemented and tested.

This application currently performs no model training. Its synthetic investigation fixtures are not a model-training dataset.

## Verification

Run npm run typecheck, npm run lint, npm test, npm run test:e2e and npm run build after material changes. Production offline verification uses CASEWEAVE_PRODUCTION_TEST=true with the offline Playwright spec. E2E mode disables Firebase configuration and uses its own local port; live inference checks are opt-in and must use synthetic or public inputs. Update docs/PROGRESS.md and docs/FINAL_REPORT.md with actual results and blockers.
