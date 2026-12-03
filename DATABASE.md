# Database

## Local storage

The application uses the Node.js SQLite module. The default database path is `.data/vitanexus.sqlite`, relative to the project directory. Set `VITA_DB` in `.env` to choose a different file. `.data/` is ignored by Git.

[server/schema.sql](server/schema.sql) contains the relational schema and indexes. [server/db.js](server/db.js) opens the database, enables foreign keys and WAL, applies the initialization schema and uses immediate write transactions. [server/seed.js](server/seed.js) creates five fictional patients, four demo identities and representative readings, reports, alerts, tasks, appointments and notes. The seed flag makes normal startup idempotent.

Use a separate database for a clean test or jury rehearsal:

```powershell
$env:VITA_DB = '.data/rehearsal.sqlite'
npm.cmd run seed
npm.cmd run dev
```

Stop the server and run `Remove-Item Env:VITA_DB` to restore the path from `.env`. To reset the selected file, run `npm.cmd run seed -- --reset` with the server stopped, or use **Reset demo** in the authorized interface. Reset removes all current demo changes and restores the fictional baseline.

## Relational model

| Tables | Purpose and constraints |
| --- | --- |
| `patients`, `users`, `assignments` | Patient registration, demo role and language profiles, and a many-to-many clinician assignment table |
| `vitals`, `simulator` | Source-labelled readings and one scheduled synthetic run per patient |
| `reports`, `results` | Original document BLOB, extraction provenance, review status and version, nullable comparison fields |
| `alerts` | Alert reasons, occurrence count, stage, owner and timestamps. A partial unique index groups open records for one patient, rule and source. |
| `tasks`, `appointments` | Persistent follow-up and scheduling records. A task may link to a report or an alert. |
| `notes`, `documents` | Clinician notes and editable briefing and handover drafts with an approval record |
| `events` | Shared append workflow for patient timeline entries, audience-scoped notifications and audit metadata |
| `sessions`, `config` | Hashed demo session tokens, expiry, warning rules and seed marker |

The baseline patient login owns only **VN-101 (Asha Rao)**. The baseline doctor is assigned to all five patients and the nurse to the first three. The administrator can change registration and assignments. Application access checks gate clinical views before querying records.

## Managed PostgreSQL migration

1. Create a disposable Supabase project. Review and apply the [candidate PostgreSQL migration](supabase/migrations/20261203000100_vitanexus_core.sql) before connecting any shared environment. Map integer flags to `boolean`, timestamps to `timestamptz`, BLOBs to private storage object keys or `bytea`, and generated integer IDs to identity columns. Keep stable patient, staff and report IDs for existing relationships. Preserve the partial uniqueness constraint for unresolved grouped alerts.
2. Replace demo sign-in and the local session table with Supabase Auth. Associate `auth.users.id` with a role profile, patient record or staff assignment. Use a privileged server operation for role and assignment updates.
3. Verify the candidate's scope policies against actual Auth claims. The migration enables RLS on the schema, restricts authenticated clients to scoped reads and creates a private `vitanexus-reports` bucket. Keep writes behind an authorized server adapter and expose the custom `vita` schema through the data API only if the client needs scoped reads. Reconcile the bucket policy with any existing storage policies in the target project. PostgreSQL combines permissive policies with OR.
4. Replace the SQLite adapter with PostgreSQL transactions. Keep alert grouping, report review version checks, follow-up mutation and audit writes atomic. Stage uploads privately and publish the database record only after object storage succeeds. Add a retryable cleanup operation for staged objects whose database write fails. Use synthetic fixture rows and normalized UTC timestamps for migration rehearsal.
5. Verify access policies for two patient identities and clinicians with different assignments, along with stale review writes and duplicate alert handling. Add Realtime only for rows authorized to the subscription's session.

The shipped local adapter uses SQLite. The candidate migration has not been run against a Supabase or PostgreSQL instance. Its table and column names require a server adapter. Patient intake and extracted free text use staff-only companion tables. Local sessions are intentionally replaced by managed authentication on this path.
