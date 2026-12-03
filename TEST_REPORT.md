# VitaNexus AI test report

Tests ran on Windows with Node.js 22.20.0, npm 10.9.3, SQLite through Node and installed Chromium via the Chrome DevTools Protocol. Backend integration tests use a disposable SQLite file. Browser tests use disposable SQLite and browser profiles by default.

| Check | Observed result |
| --- | --- |
| `npm.cmd run build` | Passed. Vite produced the production assets under `dist/`. |
| `npm.cmd test` | 17 passed, 0 failed, 0 skipped. |
| `npm.cmd run test:browser` | 31 browser checks passed with no browser console or unhandled runtime errors. |
| `npm.cmd run dev` | Started locally. HTTP checks returned 200 for landing, login, app entry, session API and favicon. |
| Responsive QA | Browser measured the landing page at 1440, 768 and 390 px. The patient report workspace had no horizontal overflow at 390 px. Screenshots were inspected for the landing page, doctor overview, report review and mobile patient appointment view. |

## Exercised paths

- Authorization checks covered signed-out access, demo cookies, role switches, invalid roles or values, a cross-site mutation, unassigned nurse access, and the patient report release boundary.
- Warning tests covered recent same-source trends, detection grouping, missing readings, stage order, assigned-user acknowledgment and the requirement to complete linked follow-up before resolution.
- The API test reopened the SQLite file and confirmed that approved documents and a cancelled appointment persisted. It also exercised creation and editing of appointments.
- Extraction tests compared two text fixtures, a two-page searchable PDF, PNG, JPG and an image-only PDF with synthetic ground truth. The OCR fixtures kept extracted rows uncertain pending verification. The PDF integration test verified the four printed values, flags and page numbers and checked that the original download was byte-for-byte identical.
- Browser checks exercised direct demo entry, patient search, manual and simulated readings, alert assignment and acknowledgment, report upload and original-preview modal, verified results, briefing approval, handover draft, calendar, confirmation-only reminder, switching to the patient account, English and Kannada explanations, mobile navigation and staff role pages.
- Browser checks covered keyboard activation of the public menu and reduced-motion behavior on the role picker. Gemini failure and a valid curated provider response were simulated in isolation.

## Remaining verification

- The public page has an optional locally loaded GSAP path. The verified build uses Web Animations and CSS. The restricted package registry prevented adding GSAP and Playwright, so the browser checks use Chromium automation directly.
- Live Gemini, Linux OCR, device-specific speech voices and external reminder delivery were outside the available environment. Reminder links open a draft or confirmation for the user.
- Supabase Auth, Realtime, durable hosted storage and the candidate PostgreSQL migration need a configured test project. Deployment and hosted role behavior are pending.
- PDF parsing and OCR were evaluated against the supplied fixtures. Report formats and scan quality vary. Locale coverage focuses on Kannada report explanations, preference and the patient overview. The prototype has no clinical validation.

## Repair edition, 3 December 2026

The final production build passed. Node passed 17 tests and Chromium passed 45 checks, with a clean browser console. The expanded workflow covered direct routes, reload and browser history, sign out and re-entry, one-second simulation and pause/resume, three unseen PDF uploads with distinct results, native PDF downloads, Kannada preference persistence and saved handover edits. For the current connectivity diagnosis and deployment status, see [AUDIT_REPORT.md](AUDIT_REPORT.md).

## Cinematic edition, 3 December 2026

The final production bundle built successfully. The backend suite passed 17 tests and the Chromium suite passed 52 checks, including separated account/demo routes, animated lighting, pause, reduced motion, scrolling workspace navigation, fresh report uploads and the clinical workflow. See [AUDIT_REPORT.md](AUDIT_REPORT.md).

## Medical edition, 3 December 2026

| Check | Observed result |
| --- | --- |
| `npm.cmd run build` | Passed. Vite produced the production bundle (the GSAP runtime raises the main chunk above the 500 kB warning threshold). |
| `npm.cmd test` | 17 passed, 0 failed. |
| `npm.cmd run test:browser` | 60 Chromium checks passed with no console or unhandled runtime errors. |
| Motion | Verified GSAP and ScrollTrigger load; the ECG group transform changes over time; scroll reveals complete; reduced motion yields zero animations on the role picker. |
| Language | Public English/Kannada switch, doctor/nurse/administrator Kannada navigation, patient Kannada explanation and reload persistence. |
| Theme | Dark theme applies and light restores after the 260 ms transition, without a reload. |
| Layout | Public and patient report pages have no horizontal overflow at 390, 768, 1024 and 1440 px. |
| Regression | Manual and simulated vitals, alert lifecycle, three fresh PDF uploads, PDF export, briefing, handover, appointments, reset and sign-out all passed. |

Screenshots for this run are in `artifacts/medical/`. Free-text records, uploaded source content, server validation strings and clinical source documents are intentionally not machine-translated. Live Gemini, managed authentication and hosted deployment remain unverified.

## Internal workspace edition, 3 December 2026

| Check | Observed result |
| --- | --- |
| `npm.cmd run build` | Passed (main chunk 546 kB; Vite advisory only). |
| `npm.cmd test` | 17 passed, 0 failed. |
| `npm.cmd run test:browser` | 69 Chromium checks passed, no console or unhandled runtime errors. |
| Internal environment | Verified `--canvas` is `#dcebf5`, `.workspace-backdrop` renders, and the circuit `stroke-dashoffset` changes over time. |
| Role layouts | Verified doctor role class and dashboard, administrator operational map, and all four workspaces load. |
| Chart | Verified one visible latest marker plus invisible hover targets, grid, unit label and latest-point highlight. |
| Kannada | Verified structured source labels translate, generated appointment titles translate, user-entered titles stay intact, and report downloads use a readable Kannada filename. |
| Regression | Monitoring cadence, manual entry, pause/resume, alerts, three fresh PDF uploads, explanations, briefing, handover, appointments, reset, sign-out and themes all passed. |

Screenshots are in `artifacts/internal/`. Remaining English is limited to genuinely user-entered or source content, standard medical units, server validation text, and PDF/SBAR source documents.

## Living clinical edition, 4 December 2026 — verification status

| Check | Observed result |
| --- | --- |
| `npm.cmd run build` | Not executed in this session. The Bash classifier returned "temporarily unavailable" for the command. |
| `npm.cmd test` | Not executed in this session for the same environment reason. |
| `npm.cmd run test:browser` | Not executed in this session for the same environment reason. |
| `git diff --check` | No whitespace errors reported. |
| Static audit | New modules and views were inspected; the new translation and journey unit tests are present, and the Chromium workflow now includes living-surface, journey, intelligence and Kannada overflow assertions. |

The previous verified baseline is the internal-workspace edition above (17 backend tests and 69 Chromium checks). The living-surface, Nexus Intelligence, journey and Kannada changes must be considered **implemented but runtime-unverified** until the three commands are run in an environment where the Bash classifier is available. Do not cite this edition as a passing test run.

### Added checks waiting to run

- `tests/journey.test.js`: no-record, persisted-evidence, closed-loop and open-alert journey states.
- `tests/i18n.test.js`: literal `t('...')` key coverage, non-empty Kannada values and Kannada-script presence.
- `tests/workflow.test.js`: authenticated `/api/intelligence`, no credential fields, and administrator operational totals.
- `tests/browser-workflow.mjs`: idle panel-surface motion, journey stage selection, intelligence source labelling, grounded report output and Kannada navigation/journey overflow.
