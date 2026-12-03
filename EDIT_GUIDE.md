# Editing VitaNexus AI

Run `npm.cmd run dev` from the project folder. Vite refreshes the interface after client changes. The Node development process restarts when a server file changes. Use the identifiers below if later edits shift line numbers.

## Medical edition (current)

| Change | File and searchable identifier |
| --- | --- |
| Website name, tagline, public copy | [client/brand.js](client/brand.js) — `BRAND`, `PUBLIC_NAV`, `FEATURES`, `CARE_STEPS`, `FAQ` |
| Logo and brand mark | [client/Landing.jsx](client/Landing.jsx) — `function Logo` |
| Landing headline lines | [client/Landing.jsx](client/Landing.jsx) — `headline` inside `Landing` |
| Medical palette and surfaces | [client/medical.css](client/medical.css) — `--medical-bg`, `--medical-teal`, `--medical-grid` |
| Graph-paper grid, technical frame, scan line | [client/MedicalBackground.jsx](client/MedicalBackground.jsx) — `MedicalBackdrop`, `MedicalGrid` |
| Continuous ECG waveform | [client/MedicalBackground.jsx](client/MedicalBackground.jsx) — `ECG_PATH`, `EcgTrack`, `useSignalMotion` |
| Monitor plate on landing/demo | [client/HealthcareVisual.jsx](client/HealthcareVisual.jsx) — `HeartCore` |
| GSAP registration | [client/gsap.js](client/gsap.js) — registers `useGSAP`, `ScrollTrigger`, `Flip` |
| Landing intro and scroll choreography | [client/Landing.jsx](client/Landing.jsx) — `usePublicMotion` |
| Section reveals, route entrance, Flip queue | [client/motion.js](client/motion.js) — `useSectionReveals`, `useRouteEntrance`, `useReorder` |
| English/Kannada store and dictionary | [client/i18n.js](client/i18n.js) — `setLanguage`, `useLanguage`, `useT`, `kn` |
| Language and theme controls | [client/shared.jsx](client/shared.jsx) — `LanguageSelect`, `ThemeSelect` |
| Theme palette (light/dark) | [client/medical.css](client/medical.css) — `:root[data-vita-theme='dark']` |
| Internal ice-blue workspace palette | [client/medical.css](client/medical.css) — `[data-vita-theme='light'] .workspace`, `--medical-glacier`, `--medical-aqua` |
| Persistent workspace backdrop | [client/MedicalBackground.jsx](client/MedicalBackground.jsx) — `WorkspaceBackdrop`; rendered in [client/main.jsx](client/main.jsx) |
| Role accents and compositions | [client/medical.css](client/medical.css) — `.workspace.role-doctor`, `.role-patient`, `.role-nurse`, `.role-admin` |
| Internal entrance and section motion | [client/motion.js](client/motion.js) — `useRouteEntrance`, `useSectionReveals` |
| Trend chart presentation | [client/Chart.jsx](client/Chart.jsx) — `TrendChart`, `.chart-latest`, `.chart-hit` |
| Generated record titles | [client/shared.jsx](client/shared.jsx) — `displayRecordTitle` |
| Kannada source and status labels | [client/i18n.js](client/i18n.js) — `kn` keys `simulator`, `Demo seed`, `Report follow-up` |
| Role cards and demo entry | [client/Landing.jsx](client/Landing.jsx) — `DemoWorkspace`, `vn-login__role` |
| Obsolete account routes | [client/main.jsx](client/main.jsx) — `accountMode` redirects to `/demo` |
| Motion timings | [client/brand.js](client/brand.js) — `MOTION`; landing GSAP durations in `usePublicMotion` |
| Reusable animated panel surface | [client/ClinicalSurface.jsx](client/ClinicalSurface.jsx) — `ClinicalSurface`, `surfaceVariantFor` |
| Panel surface assignment | [client/shared.jsx](client/shared.jsx) — `Panel`, `surface` prop |
| Offscreen/hidden-tab motion pausing | [client/Ambient.jsx](client/Ambient.jsx) — `useAmbientDirector` |
| Living materials, motion families, Kannada layout | [client/living-surfaces.css](client/living-surfaces.css) — `clinical-surface`, `journey`, `intel`, `html[lang='kn']` |
| Patient Intelligence Journey derivation | [client/journey.js](client/journey.js) — `deriveJourney`, `JOURNEY_STAGES` |
| Journey presentation | [client/Journey.jsx](client/Journey.jsx) — `PatientIntelligenceJourney` |
| Nexus Intelligence workspace | [client/Intelligence.jsx](client/Intelligence.jsx) — `Intelligence`; route in `client/main.jsx` and `client/navigation.js` |
| Provider status and request budget | [server/api.js](server/api.js) — `/api/intelligence`, `allowModelRequest` |
| Server/transport message localisation | [client/messages.js](client/messages.js) — `localizeServerMessage`, `localizeClinicalDetail` |
| Synthetic monitoring cadence | [server/monitoring.js](server/monitoring.js) — `simulationTick` (interface refresh is 1 s) |

The medical background is layered: CSS/SVG graph paper, technical corner marks, a travelling ECG signal, and a restrained scan line. All decorative layers use `pointer-events: none`. The ECG is branding, not a vital-sign chart; the real synthetic trend chart remains in `client/Chart.jsx`.

Account sign-in, registration and recovery are not part of this prototype. `/login`, `/register` and `/recovery` resolve to the demo role picker. If an identity provider is added later, replace the `accountMode` redirect and add a server-side auth adapter; do not re-enable inert forms.

Kannada is stored per demo account on the server and in `localStorage` for the public site. A language change updates the subscribed UI immediately. Application-controlled labels, navigation, validation messages and the stable set of server errors are translated at the presentation layer. Free-text clinical records, uploaded report content, original clinical source text and unknown server messages may legitimately remain English; the interface states this limitation. Kannada uses the local Noto Sans Kannada/Nirmala UI/Tunga stack, zero letter spacing, taller line heights and wrapping navigation rather than clipping. Add new interface strings to both the component and the `kn` dictionary in [client/i18n.js](client/i18n.js); `tests/i18n.test.js` fails when a literal `t('...')` key has no Kannada entry.

| Change | File and current line | Search for |
| --- | --- | --- |
| Visible website name, tagline, and public copy | [client/brand.js:1](client/brand.js#L1) | `BRAND`, `PUBLIC_NAV`, `FEATURES`, `FAQ` |
| Landing-page headline | [client/brand.js:6](client/brand.js#L6) | `headline` |
| App shell colors and shared palette | [client/app.css:3](client/app.css#L3) | `:root`, `--raw-teal`, `--action` |
| Fonts | [client/app.css:9](client/app.css#L9) | `--font-heading`, `--font-body`, `--font-kannada` |
| Portal button styles | [client/app.css:57](client/app.css#L57) | `.button`, `.button.primary` |
| Landing-page buttons and labels | [client/Landing.jsx:277](client/Landing.jsx#L277) | `Landing`, `Explore Live Demo` |
| Header logo and browser icon | [client/Landing.jsx:13](client/Landing.jsx#L13) and [public/favicon.svg](public/favicon.svg) | `Logo`, `favicon` |
| Public preview graphics | [client/Landing.jsx:95](client/Landing.jsx#L95) | `PreviewChart`, `ClinicalPreview` |
| Landing-page layout | [client/landing.css:97](client/landing.css#L97) | `.vn-hero__layout`, `.vn-section` |
| Dashboard layout | [client/app.css:181](client/app.css#L181) | `.overview-grid`, `.priority-panel` |
| Pages and navigation | [client/navigation.js:15](client/navigation.js#L15) | `navigation` |
| Landing and portal animation | [client/brand.js:74](client/brand.js#L74), [client/Landing.jsx:27](client/Landing.jsx#L27), and [client/app.css:157](client/app.css#L157) | `MOTION`, `usePublicMotion`, `panel-in` |
| Dashboard counts and query data | [client/Overview.jsx:31](client/Overview.jsx#L31) and [server/workspace.js:4](server/workspace.js#L4) | `Overview`, `workspace` |
| Simulator readings and cadence | [server/monitoring.js:38](server/monitoring.js#L38) | `scenarios`, `simulationTick` |
| Alert thresholds and trend points | [server/rules.js:1](server/rules.js#L1) | `defaultRules`, `evaluateWarning` |
| Text/PDF/OCR extraction | [server/reports.js:100](server/reports.js#L100) | `extractReport`, `parseReportText` |
| Gemini and local explanation | [server/report-explanation.js:104](server/report-explanation.js#L104) | `explainReport` |
| SQLite connection and schema | [server/db.js:7](server/db.js#L7) and [server/schema.sql](server/schema.sql) | `openDatabase`, `VITA_DB` |
| Synthetic patients and reset | [server/seed.js:5](server/seed.js#L5) | `patients`, `seedDemo`, `resetDemo` |

## Small edits

Change the strings in `BRAND.headline` to change the three lines of the hero. The browser tab's initial title is also in [index.html](index.html).

```js
// Before
headline: ["Human Care.", "Intelligent Technology."],
// After
headline: ["Human Care.", "Connected Technology."],
```

Component tokens keep spacing and controls consistent. For example, to round portal button corners by another two pixels, edit `--button-radius` in `client/app.css`.

```css
/* Before */
--button-radius: 8px;
/* After */
--button-radius: 10px;
```

Change the opening animation speed in `client/brand.js`.

```js
// Before
entranceMs: 720,
// After
entranceMs: 650,
```

Change warning thresholds through Doctor → Settings for a running demo, or edit `defaultRules` for future databases. A saved settings override persists across restarts. Use this example with synthetic data.

```js
// Before
spo2Low: 93,
// After
spo2Low: 94,
```

To replace the database location, change the application-specific `VITA_DB` value in your local `.env`. Keep that file out of Git. To regenerate the seeded records after a seed change, use **Settings → Reset demo** or run `npm.cmd run seed -- --reset` while the app is stopped. This clears demo additions.

## Repair edition

| Change | File and current line | Search for |
| --- | --- | --- |
| Same-origin requests and response checks | [client/api.js:21](client/api.js#L21) | `request`, `validResponse` |
| Session restoration and read refresh | [client/main.jsx:61](client/main.jsx#L61) | `restore`, `refresh`, `poll` |
| Kannada interface labels | [client/i18n.js:1](client/i18n.js#L1) | `kn`, `translate` |
| Page motion and priority queue animation | [client/motion.js:6](client/motion.js#L6) | `useRouteEntrance`, `useReorder` |
| New palette and layouts | [client/redesign.css:1](client/redesign.css#L1) | `--mint`, `.monitor-body`, `.report-workbench` |
| Live chart and monitor controls | [client/Chart.jsx:11](client/Chart.jsx#L11), [client/Monitoring.jsx:16](client/Monitoring.jsx#L16) | `TrendChart`, `VitalChart`, `control` |
| Simulator schedule | [server/monitoring.js:44](server/monitoring.js#L44) | `simulationTick`, `readingAt` |
| Report workbench | [client/Reports.jsx:16](client/Reports.jsx#L16) | `Reports`, `ReferenceBar`, `Explanation` |
| PDF layout and contents | [server/pdf-export.js:27](server/pdf-export.js#L27) | `exportPdf`, `reportPdf` |

For example, adjust the route entrance duration in `client/brand.js`.

```js
// Before
routeMs: 290,
// After
routeMs: 320,
```

`client/redesign.css` now sets the shared midnight and teal primitives and overrides the original app layout. For reports with a title or date printed in the source, `extractReport` reads explicit `Report title:` and ISO `Report date:` fields from directly extracted text. If the source supplies neither, the interface shows the upload label and an unverified report date.

## Cinematic edition

| Change | Source | Search for |
| --- | --- | --- |
| Brand headline and supporting line | [client/brand.js](client/brand.js) | `BRAND`, `headline`, `supporting` |
| Dark palette, graphic layout and interaction styling | [client/cinematic.css](client/cinematic.css) | `--space-black`, `.vn-hero__art`, `.command-section` |
| Background lighting, orbit artwork and pause control | [client/HealthcareVisual.jsx](client/HealthcareVisual.jsx) | `AnimatedHealthcareBackground`, `HeartCore` |
| Account screens and role cards | [client/Landing.jsx](client/Landing.jsx) | `AccountAccess`, `DemoWorkspace`, `AccountVisual` |
| Public scroll reveals and product story | [client/Landing.jsx](client/Landing.jsx) | `usePublicMotion`, `ProductStories`, `data-public-reveal` |
| Command center and navigation | [client/CommandSections.jsx](client/CommandSections.jsx), [client/main.jsx](client/main.jsx) | `CommandSections`, `useCommandSection`, `#command-` |
| Theme and motion preferences | [client/preferences.js](client/preferences.js), [client/Settings.jsx](client/Settings.jsx) | `usePreferences`, `setPreference` |

The server still schedules synthetic readings in `server/monitoring.js`. The public dashboard preview uses the clearly labelled sample scenarios in `client/Landing.jsx`. Only the clinical dashboard reads live synthetic records from the authenticated demo workspace.

## Light clinical palette

Edit `client/clinical-light.css` for the default light palette and surfaces. `HeartCore` in `client/HealthcareVisual.jsx` draws the decorative ECG-style trace. `MOTION` in `client/brand.js` controls entrance and reveal timing. `TrendChart` in `client/Chart.jsx` animates the display of existing recorded readings.
