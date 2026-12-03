# Architecture

## Application boundaries

```mermaid
flowchart LR
    A[React workspace] -->|Same-origin JSON or multipart| B[Node HTTP API]
    B --> C[Demo session and patient authorization]
    C --> D[Application actions and validation]
    D --> E[(Local SQLite)]
    D --> F[Report extraction and reference comparisons]
    F --> G[English or Kannada explanation]
    G -. Separate app credential .-> H[Optional Gemini service]
```

Vite serves the React application during development and compiles static assets for the built application. The API applies role and record permissions before reading or changing data. Clinical views refresh the role-scoped workspace snapshot once per second following completion of the previous request and skip polling in hidden tabs. Dashboard figures are calculated from persisted records. The simulation runs on the server and advances from SQLite state while the application is running. The session selector creates a synthetic demo identity. Do not treat it as production authentication.

SQLite provides durable storage for a single Windows demo host. Server writes maintain relationships between patients, vitals, reports, alerts and coordination records. The database stores original uploads as BLOBs and review updates replace rows inside a transaction. The report version prevents a clinician from overwriting a newer review. Any future multi-user hosted mode requires managed identity, durable PostgreSQL and private object storage or an equivalent durable document store.

## Monitoring and coordination

Staff enter synthetic measurements or run the labelled simulator. The warning engine evaluates demonstration thresholds and trends with deterministic rules. The resulting alert carries the reason, source and timestamp. Repeated readings can accumulate on a grouped alert, and recent synthetic events can be followed through the workspace.

The workflow is **Monitor → Analyze → Alert → Review → Act → Follow up**. The action lifecycle tracks assignment, acknowledgment, review, follow-up and resolution as distinct steps. Briefings and SBAR-inspired handovers are generated from timestamped workspace records and saved as editable drafts until a clinician approves them. Patient-facing explanations describe what report values represent and how they compare with the reference interval.

## Report pipeline

1. Accept an upload within the file limits and check its type.
2. Extract text from the uploaded document or obtain text by OCR where available.
3. Parse test rows into test name, reported value, unit, reference interval and source.
4. Preserve uncertain rows for review. Confirm readings and intervals against the original before trusting an OCR-derived flag.
5. Calculate status from the recorded measurement and interval. Historical comparisons require compatible test identity and units.
6. Generate a plain-language explanation in English or Kannada using reviewed, structured report information. When configured, Gemini selects from approved explanation variants using structured metrics. Numeric fields and reference status still come from deterministic logic.

The built-in PDF parser handles supported text layouts. Scanned content uses Windows Media OCR with Windows PDF rendering, or Tesseract and Poppler on Linux when installed. PDF layouts, encodings and OCR quality can affect extraction. Failed uploads return a visible error. If the optional language provider fails, a labelled local explanation remains available. No clinical severity classification depends on the model.

## Appointment integrations and exports

Appointment links open a location search or directions in Google Maps, or open a generic calendar entry in Google Calendar. The ICS file uses the appointment time and a generic title. WhatsApp requires a confirmation and leaves sending to the user. The email integration opens a generic mailto draft. Reviewed reports and saved clinical documents can be downloaded as branded PDFs. Clinical documents also offer a browser print action. Report PDFs use English, with Kannada available in the patient portal.

## Operating boundary

The prototype models coordination using synthetic records and demonstration warning rules. Real deployment would require clinical review, validated identity and role assignments, appropriate retention, data protection controls and a production audit policy. See [DEPLOYMENT.md](DEPLOYMENT.md).
