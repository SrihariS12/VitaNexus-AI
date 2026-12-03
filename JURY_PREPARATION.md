# Jury preparation

## Opening statement

“VitaNexus AI brings two problems into one care workflow. A doctor can spot a synthetic change in vitals, verify what the lab actually reported, and assign the next action. The patient sees an explanation in English or Kannada. The task stays visible until someone records what happened.”

## What to show

| Question | Evidence in the demo |
| --- | --- |
| How does this address PS 10? | Start a labelled synthetic deterioration scenario or enter demo readings and open the resulting alert with its rule, source and timestamp. |
| How does this address PS 11? | Upload a sample whose values the jury can inspect, compare result flags with its printed reference intervals, then switch the explanation to Kannada. |
| What is the main innovation? | Follow a single alert as responsibility moves from detection to assignment, acknowledgment, review, follow-up and eventual resolution. The queue exposes open work. |
| Where is the technical work? | The browser talks to a server API that validates input and persists records in SQLite. The report extractor and warning rules execute against actual inputs. |
| Why is there a social benefit? | Patients can understand the stated findings in their preferred language. Staff can see ownership and pending work during a shift change. Mismatches and uncertainty remain visible for human review. |

## Likely questions

**How do you stop the AI from inventing values?**  
Numeric values and reference intervals come from the extraction and review pipeline. Their status is computed deterministically. Explanations use structured report information, and the local fallback clearly identifies its source. The prototype requires clinical review of extracted data.

**How do you establish clinical severity?**  
The demonstration warning engine uses labelled rules and trends. The operator can inspect why a warning appeared. These demonstration thresholds have no claim of clinical validation.

**What if a report has no reference interval or a blurred unit?**  
The extraction remains uncertain. The reviewer checks the original report and corrects or confirms the recorded values. Numeric status is only meaningful once the necessary comparison data is established.

**Why use SQLite?**  
A local server and database let a jury use the complete workflow on a laptop without external credentials. Supabase Auth, PostgreSQL, RLS and private storage are the proposed managed deployment path.

**What happens if Gemini is down?**  
The application can show deterministic English or Kannada explanations and labels that source. Alert severity and workflow persistence do not depend on an AI provider.

**How do you protect patient access?**  
The API checks the role and patient record scope. The role chooser exists for fictional records in the hackathon. A real deployment would replace it with managed identity and enforce patient scope at the database and private document layers.

**How do you show the care loop is durable?**  
Use a completed action with a recorded owner and linked follow-up, then revisit the patient or refresh the application. Point out the stored event and any work that remains pending.

**What can you claim about accuracy?**  
Show the specific sample values and the actual tests from [TEST_REPORT.md](TEST_REPORT.md). Extraction can vary with document layout and scan quality. The prototype has no clinical outcome or population-level accuracy claims.

Show the public **Human Care. Intelligent Technology.** page, then **Explore Live Demo → Doctor**. The sidebar on the clinical command center jumps to real-data previews. Use the links within a preview to open the full patient, monitoring, report or alert workspace. The account screens identify their missing identity-provider configuration, and the live jury workflow uses the isolated synthetic experience.
