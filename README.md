# VitaNexus AI

**Monitor. Understand. Coordinate.**

VitaNexus AI brings patient monitoring, medical report interpretation and care coordination into one workspace. It was designed for Quantum Quest 2.0 at CBIT, Kolar, combining PS 10 and PS 11 with a workflow that tracks ownership from detection through follow-up.

**Hackathon prototype. Use synthetic records only. For demonstration purposes.**

## Run in Windows PowerShell

Use Node.js 22.13 or newer and npm. From this workstation:

```powershell
Set-Location C:\Users\sriha\Documents\VitaNexus-AI
node --version
npm.cmd ci
if (-not (Test-Path -LiteralPath .env)) { Copy-Item -LiteralPath .env.example -Destination .env }
npm.cmd run dev
```

Open [http://127.0.0.1:3210](http://127.0.0.1:3210). Choose **Explore Live Demo**, then select a synthetic workspace. Account sign-in is not enabled in this prototype; the obsolete `/login`, `/register` and `/recovery` routes open the demo role picker instead. The first database initialization loads five fictional patients. Choose **Asha Rao (VN-101)** in the doctor workspace to follow the same record when switching to the patient role. Add a separate application Gemini credential to `.env` if available. The default explanation mode is rule-based and labelled in the interface. The doctor workspace also includes **Nexus Intelligence**, which clearly separates verified live-model assistance, deterministic rules and records-based drafts, plus the evidence-backed **Patient Intelligence Journey**. The report viewer can download an English PDF after clinician approval. See the [repair audit](AUDIT_REPORT.md) for current verification and local service status.

With compatible packages in the npm cache, `npm.cmd ci --offline` can install while the registry is unavailable.

## Try report extraction

Upload [metabolic-panel.pdf](public/samples/metabolic-panel.pdf) or [metabolic-panel.txt](public/samples/metabolic-panel.txt) from the doctor workspace. The [fixture guide](public/samples/README.md) lists the expected values, including results above and below the printed intervals. Scanned PDFs and JPEG or PNG reports use Windows OCR on Windows. Linux hosts need Tesseract for image OCR and Poppler for scanned PDFs.

## Build and test

```powershell
npm.cmd test
npm.cmd run build
npm.cmd start
```

Stop the development server before starting the built application on the same port. After building, run `npm.cmd run test:browser` to launch a disposable SQLite demo in Chrome or Edge. Set `VITANEXUS_BROWSER` to a Chromium executable path if needed. See [TEST_REPORT.md](TEST_REPORT.md) for the executed checks and results.

## Stack

- React and Vite render the landing page, portal, forms and clinical workflows.
- Lucide supplies interface icons. A token-based CSS layer controls the clinical theme.
- A Node.js HTTP API validates input with Zod and enforces demo roles on the server.
- SQLite stores seeded and user-created records on the server through Node's built-in SQLite module.
- The report pipeline extracts source data. Deterministic comparisons use stated reference intervals. English and Kannada explanations use a labelled rule-based fallback when an external provider is unavailable.

## Project guide

| Guide | Contents |
| --- | --- |
| [Edit guide](EDIT_GUIDE.md) | Where to change copy, styling, workflows and configuration |
| [Architecture](ARCHITECTURE.md) | Request flow, report interpretation and coordination |
| [Database](DATABASE.md) | Local schema, seed and PostgreSQL transition |
| [API guide](API_GUIDE.md) | Session, workspace, mutations and report endpoints |
| [Design system](docs/DESIGN_SYSTEM.md) | Visual decisions and skill application |
| [Deployment](DEPLOYMENT.md) | Built local demo and managed deployment path |
| [Demo script](DEMO_SCRIPT.md) | Five-minute live run |
| [Jury preparation](JURY_PREPARATION.md) | Talking points and technical questions |
| [Progress](PROGRESS.md) | Current delivery status |
