# Synthetic report fixtures

Use the doctor report analyzer to upload any file below. Every patient and interval in these fixtures is fictional. Use the printed fixture intervals only for the demo.

| File | Extraction path | Ground truth in print order |
| --- | --- | --- |
| complete-blood-count.txt | UTF-8 text | Hemoglobin 10.4 g/dL (12–15.5, low), Platelets 245 x10^9/L (150–400, in-range), White Blood Cell Count 11.6 x10^9/L (4–11, high), Reticulocyte Count 1.4 % (no interval, unknown) |
| metabolic-panel.txt | UTF-8 text | Fasting Glucose 142 mg/dL (70–99, high), Creatinine 0.91 mg/dL (0.60–1.20, in-range), Serum Sodium 133 mmol/L (135–145, low), Serum Potassium 4.2 mmol/L (3.5–5.1, in-range) |
| metabolic-panel.pdf | Searchable PDF with two pages | Same values as metabolic-panel.txt, with the sodium and potassium measurements on page 2 |
| kidney-panel.png | Image OCR | Creatinine 1.42 mg/dL (0.60–1.20, high after verification), Serum Sodium 138 mmol/L (135–145, in-range after verification), Serum Potassium 3.2 mmol/L (3.5–5.1, low after verification) |
| kidney-panel.jpg | Image OCR | Same values as kidney-panel.png |
| kidney-panel-scanned.pdf | Image-only PDF, rendered and read by OCR | Same values as kidney-panel.png |

Review all OCR fields against the original before approving a report.
