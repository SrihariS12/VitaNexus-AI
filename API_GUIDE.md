# API guide

The local API shares the portal's origin. The default base URL is `http://127.0.0.1:3210`. The synthetic role chooser issues an eight-hour, HttpOnly, SameSite=Strict `vita_session` cookie. The server stores only its hash. Preserve the cookie across requests. Write requests carry a same-origin check when the browser supplies origin metadata.

| Method and path | Input | Successful response |
| --- | --- | --- |
| `GET /api/session` | Session cookie, if present | `200 { user }`, where `user` is null when signed out |
| `POST /api/session` | JSON `{ "role": "doctor" }`. Other roles are `nurse`, `patient` and `admin`. | `200 { user }` and demo session cookie |
| `DELETE /api/session` | Session cookie | `200 { signedOut: true }` and cookie cleared |
| `GET /api/workspace` | Session cookie | `200` with role-scoped current records. Administrators also receive `operational` workflow totals: open tasks, open alerts, pending reports and unassigned patients. |
| `GET /api/intelligence` | Session cookie | `200 { providerConfigured, model, mode, note }`. Reports configuration only; it never exposes a credential and never claims a live response. |
| `POST /api/actions` | Action-specific JSON | `200` with `{ id }`, `{ reset: true }` or an empty object |
| `POST /api/reports` | Multipart fields `patientId`, `title` and `file`. Upload limit 4 MB. | `201 { id }` with a report awaiting review |
| `GET /api/reports/:id/file` | Authorized report ID | `200` with original bytes and file content type |
| `POST /api/reports/:id/explanation` | JSON `{ "language": "en" }` or `{ "language": "kn" }` | `200 { source, text, limited? }` for a reviewed report. `source` is `gemini` only when a live model produced the curated phrasing choice; otherwise it is `rule-based`. |

Clinicians see active assigned patients. Patients see only their own patient-facing records and reviewed reports. Administrators manage patient and staff registrations and assignments and see audit event metadata. Clinical document and alert details stay in the assigned clinician workspace.

## Workflow mutations

Include the fields shown after `action`. A question mark marks an optional field. Dates use ISO 8601 with an explicit offset or `Z`. The complete validation lives in [server/actions.js](server/actions.js).

| Action | Fields and behavior |
| --- | --- |
| `record-vital` | `patientId`, `hr` (bpm), `spo2` (%), `temp` (°C). Records source `manual`. |
| `start-simulator` | `patientId`, `scenario`, `intervalSeconds` (1–120), `hr?`, `spo2?`, `temp?`. Choose `stable`, `deterioration`, `recovery`, `missing` or `custom`. Custom requires all three vitals. |
| `stop-simulator` | `patientId`. Stops generating synthetic readings for that patient. |
| `change-rules` | `rules`, from the current workspace. Doctor role. |
| `transition-alert` | `alertId`, `stage`, `assigneeId?`, `note?`, `dueAt?`. Uses the full stage labels below. |
| `review-report` | `reportId`, current `version`, `results` (1–100 verified rows). Doctor role. |
| `add-note` | `patientId`, `text`. Adds a staff-only note. |
| `create-task` | `patientId`, `assigneeId`, `title`, future `dueAt`, `reportId?`. |
| `complete-task` | `taskId`. Assigned nurse or doctor with patient access. |
| `save-appointment` | `appointmentId?`, `patientId`, `title`, future `scheduledAt`, `location`. |
| `cancel-appointment` | `appointmentId`. |
| `draft-document` | `patientId`, `kind` (`briefing` or `handover`). Briefings require the doctor role. |
| `save-document` | `documentId`, `text`, `approve` (boolean). An approved document is immutable. |
| `set-language` | `language` (`en` or `kn`). Updates the current identity's preference. |
| `reset-demo` | Doctor or administrator, clears the database and reloads all synthetic records. |
| `set-assignment` | Administrator, `patientId`, `userId`, `assigned` (boolean). |
| `save-patient` | Administrator, `patientId?`, `name`, `age`, `ward`, `symptoms`, `active`. |
| `update-staff` | Administrator, `userId?`, `name`, `role` (`doctor` or `nurse`), `active`. |

The next alert stage must follow **Detected → Assigned → Acknowledged → Reviewed → Follow-up scheduled → Resolved**. Assignment requires a clinician assigned to the patient. The assigned clinician acknowledges. Review and resolution require a note. The scheduling transition needs a follow-up title in `note` and a future `dueAt`. Resolution requires completion of linked tasks.

Each reviewed report row carries `name`, nullable `value`, `unit`, nullable `low` and `high`, and optional `source`, `page`, `uncertain`. The server computes status and rejects a stale version. Clear `uncertain` only after verifying the fields against the original.

## PowerShell example

```powershell
$api = 'http://127.0.0.1:3210/api'
$login = @{ role = 'doctor' } | ConvertTo-Json
Invoke-RestMethod -Uri "$api/session" -Method Post -ContentType 'application/json' -Body $login -SessionVariable VitaSession
$workspace = Invoke-RestMethod -Uri "$api/workspace" -WebSession $VitaSession
$workspace.patients | Select-Object id, name
Invoke-RestMethod -Uri "$api/session" -Method Delete -WebSession $VitaSession
```

Errors return a JSON `error` message. Common statuses are `400` for validation, `401` for a missing session, `403` for a denied role or origin, `404` for unavailable or out-of-scope records, `409` for a conflicting workflow change, `413` for an oversized upload, `415` for an unsupported content type and `422` for extraction failure.

## Configuration

| Environment variable | Purpose |
| --- | --- |
| `HOST` | Local server bind address, default `127.0.0.1` |
| `PORT` | HTTP port, default `3210` |
| `VITA_DB` | Path to the server-side SQLite file |
| `VITA_SECURE_COOKIE` | Set to `1` when serving over HTTPS through a trusted proxy |
| `GEMINI_API_KEY` | Optional, separately provisioned application credential |
| `GEMINI_MODEL` | Optional Gemini model selection |

Keep the application provider credential server-side. With the key unset or provider unavailable, the explanation endpoint uses the labelled local fallback. A newly generated explanation is cached by report ID, report version and language. Uncached model requests are bounded per signed-in user and globally per hour; when the budget is exhausted the endpoint returns a rule-based explanation with `limited: true`. The model never receives patient identifiers, uploaded report text, source passages, measurements or units — only a status and approved phrasing alternatives.

## Repair endpoints and controls

- `GET /api/health` checks that the server is responding and SQLite accepts a query.
- `GET /api/reports/:id/summary.pdf` returns an English PDF for a reviewed report and authorized patient or clinician.
- `GET /api/documents/:id/summary.pdf` returns a saved briefing or handover PDF for authorized staff.
- `pause-simulator`, `resume-simulator` and `reset-simulator` take `patientId`. Reset stops the run and keeps recorded history. New runs use a one-second interval by default. The monitor uses that cadence.
- New uploads accept an optional title. Directly extracted text can supply an explicit report title and ISO date. The saved filename and upload date remain available.
