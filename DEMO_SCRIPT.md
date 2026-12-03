# Five-minute jury demo

Use the local server and synthetic records only. Before the presentation, open the landing page, keep [metabolic-panel.pdf](public/samples/metabolic-panel.pdf) and its [text counterpart](public/samples/metabolic-panel.txt) ready for upload. Use **Asha Rao (VN-101)**, whose record belongs to the patient demo login.

| Time | Activity | What to say |
| --- | --- | --- |
| 0:00–0:35 | Open the landing page and show the care loop. Select **Explore Live Demo → Doctor**. Scroll the command center and use the sidebar to jump to a section. | “At a shift change, the care team needs to know which patient changed, what evidence they have, and who owns the next step.” |
| 0:35–1:20 | Jump to **Health monitoring** and choose **Open monitoring**. Select Asha Rao and start **Deterioration** under **Demo simulator**. Show the warning and its source, reason and timestamp. | “The data is synthetic. The warning comes from a deterministic rule, and the priority queue reflects persisted records.” |
| 1:20–2:20 | Open **Medical report intelligence → Open report analysis**. Upload the metabolic panel, open the original, and compare the extracted values and intervals. Fasting glucose is 142 mg/dL against 70–99, and sodium is 133 mmol/L against 135–145. Review and save the rows. | “The result flag uses the printed interval. The reviewer can correct what the extraction missed.” |
| 2:20–3:20 | Generate a clinician briefing. Open the vital alert, assign it to the signed-in doctor, acknowledge it, record a review, and schedule a follow-up. Keep the task pending. | “Acknowledging a warning is only one step. The next action and its owner stay visible.” |
| 3:20–4:15 | Switch to the patient role. Open the reviewed report and switch its explanation from English to Kannada. Open the patient's appointment and download the generic **ICS** reminder. | “The patient sees an explanation of the stated findings in a language they choose. This appointment integration uses generic details.” |
| 4:15–5:00 | Return to a clinician role. Generate a shift handover and show the pending follow-up. | “The next shift sees the same unresolved task, its owner and the evidence that led to it.” |

Use the text sample if OCR is slower than your rehearsal. Leave the external AI key unset for an offline run. If the browser demo has to be restarted, return to the patient and show that the previously saved work is still present. After the session, stop the simulator.
