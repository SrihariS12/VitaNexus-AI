export const BRAND = {
  name: "VitaNexus AI",
  title: "VitaNexus",
  suffix: "AI",
  tagline: "Monitor. Understand. Coordinate.",
  headline: ["Human Care.", "Intelligent Technology."],
  supporting: "The future of connected healthcare.",
  description: "VitaNexus AI brings patient monitoring, medical report intelligence and coordinated clinical care into one platform.",
  disclaimer: "Hackathon prototype · Synthetic data only · Not for clinical use",
  event: "Quantum Quest 2.0 · CBIT, Kolar",
};

export const PUBLIC_NAV = [
  { title: "About", href: "#about" },
  { title: "Features", href: "#features" },
  { title: "How it works", href: "#workflow" },
];

export const FEATURES = [
  {
    id: "monitoring",
    title: "Notice a change early",
    description: "Track synthetic heart rate, oxygen saturation and body temperature. Review the readings, timestamps and rules behind each warning.",
    label: "Patient monitoring",
  },
  {
    id: "reports",
    title: "Make the report readable",
    description: "Extract lab results and printed reference intervals. Clinicians can verify each row before patients read an explanation in English or Kannada.",
    label: "Medical reports",
  },
  {
    id: "coordination",
    title: "Keep follow-up visible",
    description: "Assign reviews, record actions and schedule follow-ups. Pending work carries into the next shift.",
    label: "Care coordination",
  },
];

export const CARE_STEPS = [
  { title: "Monitor", description: "Record vital readings." },
  { title: "Analyze", description: "Check trends and reports." },
  { title: "Alert", description: "Surface changes for review." },
  { title: "Review", description: "Assign and acknowledge." },
  { title: "Action", description: "Document the next step." },
  { title: "Follow up", description: "Track completion." },
  { title: "Resolve", description: "Close the reviewed issue." },
];

export const DEMO_ROLES = [
  { id: "doctor", title: "Doctor", label: "Clinical command center", description: "Prioritize patients, review reports and plan follow-ups.", details: ["Patient priority queue", "Source-linked briefings", "Alert review and assignments"] },
  { id: "patient", title: "Patient", label: "Your health, simplified", description: "Read your reviewed results and find upcoming appointments.", details: ["English and Kannada", "Reviewed lab results", "Appointment reminders"] },
  { id: "nurse", title: "Nurse", label: "Connected care operations", description: "Record vital readings and keep the next shift informed.", details: ["Assigned patients", "Manual vital entry", "Shift handovers"] },
  { id: "admin", title: "Administrator", label: "Healthcare system management", description: "See workspace access, assignments and audit activity.", details: ["Staff directory", "Patient assignments", "Audit activity"] },
];

export const FAQ = [
  {
    title: "Do I need medical devices to explore the demo?",
    description: "The monitoring workspace supports software-generated scenarios and manual entry by authorized demo staff. Readings are labelled by source.",
  },
  {
    title: "How are lab results compared?",
    description: "The report workspace uses the reference interval printed on the document or verified by a reviewer. Unclear information is flagged for review.",
  },
  {
    title: "Can patients read explanations in Kannada?",
    description: "Yes. The patient portal provides English and Kannada explanations of reviewed report results, with the measured value and stated range alongside the explanation.",
  },
  {
    title: "What should I upload for the demo?",
    description: "Use the provided synthetic sample reports or create a fictional one. The prototype is intended for the hackathon, so keep real patient information out of the workspace.",
  },
];

export const MOTION = {
  entranceMs: 780,
  routeMs: 280,
  reorderMs: 310,
  staggerMs: 60,
  revealMs: 460,
  ease: "cubic-bezier(.22,.61,.36,1)",
};

