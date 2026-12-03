import React, { useEffect, useId, useRef, useState } from "react";
import {
  Activity, ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Bell, CalendarDays,
  Check, ChevronDown, ClipboardCheck, FileText, HeartPulse, Languages, LayoutGrid,
  Menu, Network, ShieldCheck, Sparkles, Stethoscope, UserRound, UsersRound,
} from "lucide-react";
import { BRAND, CARE_STEPS, DEMO_ROLES, FAQ, FEATURES, PUBLIC_NAV } from "./brand.js";
import { AnimatedHealthcareBackground, HeartCore } from "./HealthcareVisual.jsx";
import { MedicalBackdrop, MedicalGrid, TechnicalLabel } from "./MedicalBackground.jsx";
import { usePreferences } from "./preferences.js";
import { gsap, ScrollTrigger, useGSAP } from "./gsap.js";
import { setLanguage, useLanguage, useT } from "./i18n.js";
import "./landing.css";

const roleIcons = { doctor: Stethoscope, patient: UserRound, nurse: HeartPulse, admin: ShieldCheck };
const stepIcons = [Activity, FileText, Bell, ClipboardCheck, Check, CalendarDays, ShieldCheck];

function systemReduced() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function Logo({ inverse = false, compact = false, className = "" }) {
  return (
    <span className={`vn-brand ${inverse ? "vn-brand--inverse" : ""} ${className}`}>
      <svg viewBox="0 0 40 40" className="vn-brand__mark" fill="none" aria-hidden="true">
        <rect width="40" height="40" rx="11" fill="currentColor" />
        <path d="M20 29.8 10 20.3a6 6 0 0 1 8.5-8.4l1.5 1.5 1.5-1.5a6 6 0 0 1 8.5 8.4l-10 9.5Z" stroke="white" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8.6 20h6l1.6 2 2.6-7.5 2.5 10 2.4-4.5h5.1" stroke="white" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="28.8" cy="19.8" r="2.25" fill="white" />
      </svg>
      {compact ? <span className="vn-sr-only">{BRAND.name}</span> : <span className="vn-brand__word">{BRAND.title}<span>{BRAND.suffix}</span></span>}
    </span>
  );
}

// One scoped GSAP context owns hero choreography, section reveals, path draws
// and selected scroll-linked layers. Reduced motion and the saved preference
// leave every element in its final, visible state.
function usePublicMotion(scope) {
  const { motion } = usePreferences();
  useGSAP(() => {
    if (!motion || systemReduced()) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const intro = gsap.timeline({ defaults: { ease: "power3.out" } });
      intro
        .from("[data-hero-frame]", { scaleX: 0, transformOrigin: "left center", duration: 0.85, stagger: 0.07 }, 0)
        .from("[data-hero-line]", { yPercent: 118, duration: 0.95, ease: "power4.out", stagger: 0.1 }, 0.14)
        .from("[data-hero-fade]", { y: 16, opacity: 0, duration: 0.55, stagger: 0.07 }, 0.5)
        .from(".vn-hero__art", { y: 28, opacity: 0, duration: 0.85 }, 0.36)
        .from(".vn-hero__art .heart-core", { scale: 0.97, opacity: 0.5, duration: 1, ease: "power2.out" }, 0.5);

      gsap.utils.toArray("[data-public-reveal]").forEach((section) => {
        const items = section.querySelectorAll("[data-reveal]");
        gsap.from(items.length ? items : section, {
          y: 30, opacity: 0, duration: 0.68, ease: "power3.out", stagger: 0.075,
          scrollTrigger: { trigger: section, start: "top 87%", once: true },
        });
      });

      gsap.utils.toArray("[data-draw]").forEach((path) => {
        let length = 400;
        try { length = path.getTotalLength(); } catch { /* Geometry unavailable; use a safe dash. */ }
        gsap.fromTo(path, { strokeDasharray: length, strokeDashoffset: length }, {
          strokeDashoffset: 0, duration: 1.3, ease: "power2.inOut",
          scrollTrigger: { trigger: path, start: "top 92%", once: true },
        });
      });

      gsap.utils.toArray("[data-parallax]").forEach((element) => {
        gsap.to(element, {
          yPercent: Number(element.dataset.parallax) || 8,
          ease: "none",
          scrollTrigger: { trigger: element.closest("section") || element, start: "top bottom", end: "bottom top", scrub: 0.6 },
        });
      });

      ScrollTrigger.refresh();
    });
    return () => media.revert();
  }, { scope, dependencies: [motion] });
}

function PublicLanguage() {
  const language = useLanguage();
  const t = useT();
  return (
    <div className="vn-seg vn-lang-public" data-index={language === "kn" ? 1 : 0} data-count="2" role="group" aria-label={t("Interface language")}>
      <span className="vn-seg__indicator" aria-hidden="true" />
      <button type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>EN</button>
      <button type="button" lang="kn" aria-pressed={language === "kn"} onClick={() => setLanguage("kn")}>ಕನ್ನಡ</button>
    </div>
  );
}

const PREVIEW_SCENARIOS = {
  stable: { label: "Stable", heart: [76, 79, 73, 80, 78, 81, 77, 79, 78], oxygen: 98, temperature: "36.7", message: "Readings within demo limits", detail: "Latest simulated reading · 09:42", className: "stable" },
  deterioration: { label: "Deterioration", heart: [78, 82, 79, 84, 91, 94, 105, 110, 116], oxygen: 90, temperature: "38.2", message: "Review requested for new readings", detail: "Oxygen saturation 90% · Simulated · 09:42", className: "warning" },
  recovery: { label: "Recovery", heart: [114, 108, 110, 100, 96, 90, 88, 84, 82], oxygen: 97, temperature: "37.0", message: "Follow-up remains open", detail: "Readings improved · Clinician review pending", className: "recovery" },
  missing: { label: "Missing data", heart: [77, 80, 78, 82, 85], oxygen: null, temperature: null, message: "Expected reading unavailable", detail: "Last simulated reading · 09:38", className: "warning" },
};

function PreviewChart({ values, label, draw }) {
  const clipId = useId();
  const points = values.map((value, index) => [index * 43.5 + 6, 100 - (value - 60) * 1.2]);
  const stroke = points.map((point, index) => `${index ? "L" : "M"}${point[0]} ${point[1]}`).join(" ");
  const start = points[0];
  const end = points.at(-1);
  return (
    <svg className="vn-preview-chart" viewBox="0 0 360 116" preserveAspectRatio="none" role="img" aria-label={label}>
      {[24, 52, 80, 108].map((y) => <path key={y} d={`M0 ${y}H360`} className="vn-preview-chart__grid" />)}
      <path d={`${stroke} L${end[0]} 111 H${start[0]} Z`} className="vn-preview-chart__fill" />
      <clipPath id={clipId}>
        <rect data-heartbeat={draw ? "" : undefined} className="vn-preview-chart__reveal" width="360" height="116" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <path d={stroke} className="vn-preview-chart__line" />
        <circle cx={end[0]} cy={end[1]} r="4" className="vn-preview-chart__point" />
      </g>
    </svg>
  );
}

function ClinicalPreview() {
  const t = useT();
  const [selected, setSelected] = useState("stable");
  const scenario = PREVIEW_SCENARIOS[selected];
  const heart = scenario.heart.at(-1);
  const isMissing = selected === "missing";
  return (
    <div className="vn-preview">
      <div className="vn-preview__glow" aria-hidden="true" />
      <section className="vn-preview-window" aria-label={t("Interactive monitoring preview")}>
        <div className="vn-preview-window__chrome">
          <span className="vn-window-bars" aria-hidden="true"><i /><i /><i /></span>
          <span className="vn-preview-window__title">{t("Monitoring preview")}</span>
          <span className="vn-preview-window__source"><i /> {t("Synthetic data")}</span>
        </div>
        <div className="vn-preview-window__body">
          <div className="vn-preview-rail" aria-hidden="true">
            <div className="vn-preview-rail__brand"><HeartPulse size={17} /></div>
            <LayoutGrid size={15} />
            <Activity size={16} className="vn-preview-rail__active" />
            <UsersRound size={15} />
            <FileText size={15} />
            <CalendarDays size={15} />
            <span className="vn-preview-rail__avatar">VN</span>
          </div>
          <div className="vn-preview-data">
            <div className="vn-preview-data__heading">
              <div><p>{t("VITAL TREND")}</p><h2>{t("Patient monitoring")}</h2></div>
              <span className="vn-preview-patient">{t("Demo patient")}</span>
            </div>
            <div className="vn-preview-metrics" aria-live="polite" aria-atomic="true">
              <div><span>{t("Heart rate")}</span><strong>{isMissing ? "—" : heart}</strong><small>{isMissing ? "" : " bpm"}</small></div>
              <div><span>SpO₂</span><strong>{scenario.oxygen ?? "—"}</strong><small>{scenario.oxygen ? "%" : ""}</small></div>
              <div><span>{t("Temperature")}</span><strong>{scenario.temperature ?? "—"}</strong><small>{scenario.temperature ? " °C" : ""}</small></div>
            </div>
            <div className="vn-preview-trend">
              <div className="vn-preview-trend__key"><span><i /> {t("Heart rate")}</span><span>09:34–09:42</span></div>
              <PreviewChart values={scenario.heart} label={`${t("Synthetic heart rate readings in bpm")}: ${scenario.heart.join(", ")}`} draw={selected === "stable"} />
            </div>
            <div className={`vn-preview-status vn-preview-status--${scenario.className}`} aria-live="polite">
              {scenario.className === "warning" ? <Bell size={15} /> : <Check size={15} />}
              <div><strong>{t(scenario.message)}</strong><small>{t(scenario.detail)}</small></div>
            </div>
          </div>
        </div>
        <div className="vn-preview-scenarios" role="group" aria-label={t("Try a scenario")}>
          <span>{t("Try a scenario")}</span>
          <div>{Object.entries(PREVIEW_SCENARIOS).map(([id, item]) => <button key={id} type="button" onClick={() => setSelected(id)} aria-pressed={selected === id}>{t(item.label)}</button>)}</div>
        </div>
      </section>
    </div>
  );
}

function PublicHeader() {
  const menu = useRef(null);
  const t = useT();
  return (
    <header className="vn-header">
      <div className="vn-container vn-header__inner">
        <a href="/" className="vn-header__logo"><Logo /></a>
        <nav aria-label={t("Primary navigation")} className="vn-header__links">
          {PUBLIC_NAV.map((item) => <a key={item.href} href={item.href}>{t(item.title)}</a>)}
        </nav>
        <div className="vn-header__actions">
          <PublicLanguage />
          <a className="vn-btn vn-btn--small vn-btn--dark" href="/demo">{t("Explore Live Demo")} <ArrowUpRight size={15} /></a>
          <details className="vn-mobile-nav" ref={menu}>
            <summary aria-label={t("Open navigation")}><Menu size={21} /></summary>
            <nav aria-label={t("Mobile navigation")}>
              {PUBLIC_NAV.map((item) => <a key={item.href} href={item.href} onClick={() => { menu.current.open = false; }}>{t(item.title)}</a>)}
              <a href="/demo" onClick={() => { menu.current.open = false; }}>{t("Explore Live Demo")}</a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

function SectionHeading({ index, label, title, description, children }) {
  const t = useT();
  return (
    <div className="vn-section-heading" data-reveal>
      <span className="section-index"><b>{index}</b><span>{t(label)}</span></span>
      <h2>{t(title)}</h2>
      {description && <p>{t(description)}</p>}
      {children}
    </div>
  );
}

function ChallengeSection() {
  const t = useT();
  const challenges = [
    ["Scattered records", "Readings, reports and notes live apart, so context is rebuilt by hand.", Activity],
    ["Unfamiliar reports", "A printed reference interval is not the same as an explanation a person can use.", FileText],
    ["Follow-up drift", "Without a visible owner and due date, the next step disappears between shifts.", CalendarDays],
  ];
  return (
    <section className="vn-section vn-about" id="about" data-public-reveal>
      <div className="vn-container">
        <div className="vn-about__grid">
          <SectionHeading index="01" label="Healthcare challenges" title="Care gets harder when the record is scattered."
            description="Clinicians have to piece together readings, lab reports and handover notes. Patients often receive reports full of unfamiliar terms, sometimes in a language they don’t read comfortably." />
          <div className="vn-challenge-grid">
            {challenges.map(([title, body, Icon]) => (
              <article className="vn-challenge" key={title} data-reveal>
                <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
                <h3>{t(title)}</h3>
                <p>{t(body)}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function MonitoringGraphic() {
  const t = useT();
  return (
    <div className="vn-story__visual vn-monitor-graphic">
      <div className="vn-monitor-graphic__head">
        <span className="vn-story__tag">{t("Synthetic preview")}</span>
        <small>09:34–09:42</small>
      </div>
      <svg viewBox="0 0 400 118" aria-hidden="true" className="vn-monitor-graphic__plot">
        {[26, 52, 78, 104].map((y) => <path key={y} d={`M0 ${y}H400`} stroke="var(--medical-line)" strokeWidth=".8" />)}
        {[80, 160, 240, 320].map((x) => <path key={x} d={`M${x} 0V118`} stroke="var(--medical-line)" strokeWidth=".8" opacity=".55" />)}
        <path data-draw d="M0 84 L32 76 L58 88 L92 58 L124 66 L156 50 L190 62 L226 42 L260 50 L294 36 L330 48 L366 32 L400 40"
          fill="none" stroke="var(--medical-teal)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="400" cy="40" r="4" fill="var(--medical-teal)" />
      </svg>
      <div className="vn-story__readings"><b>88 bpm</b><b>97% SpO₂</b><b>36.8 °C</b></div>
      <p className="vn-story__tag" style={{ marginTop: 10 }}>{t("Source-labelled synthetic readings")}</p>
    </div>
  );
}

function ReportGraphic() {
  const t = useT();
  return (
    <div className="vn-story__visual vn-report-panel">
      <span className="vn-story__tag">{t("Sample lab report")}</span>
      <div className="vn-doc-graphic" aria-hidden="true">
        <div className="vn-doc-graphic__sheet" />
        <div className="vn-doc-graphic__sheet" />
        <div className="vn-doc-graphic__sheet">
          <strong>{t("COMPLETE BLOOD COUNT · SYNTHETIC")}</strong>
          <div className="vn-doc-graphic__row" data-flag="low"><span>{t("Hemoglobin")}</span><em>10.8 g/dL · {t("Below range")}</em></div>
          <div className="vn-doc-graphic__row"><span>{t("White blood cells")}</span><em>7,300 cells/uL</em></div>
          <div className="vn-doc-graphic__row"><span>{t("Platelets")}</span><em>233,000 cells/uL</em></div>
          <small className="vn-story__tag">{t("English · ಕನ್ನಡ · Clinician review")}</small>
        </div>
      </div>
    </div>
  );
}

function BriefingGraphic() {
  const t = useT();
  const items = [t("Recorded patient history"), t("Recent report findings"), t("Pending clinical reviews"), t("Linked follow-up tasks")];
  return (
    <div className="vn-story__visual vn-briefing-panel">
      <span className="vn-story__tag">{t("Source-linked briefing")}</span>
      <div className="vn-brief-illustration">
        {items.map((item) => <span key={item}><Check size={15} aria-hidden="true" />{item}</span>)}
      </div>
      <div className="vn-briefing-panel__meta">
        <span><Activity size={14} /> {t("Vital readings")}</span>
        <span><FileText size={14} /> {t("Reviewed reports")}</span>
        <span><ClipboardCheck size={14} /> {t("Open follow-ups")}</span>
      </div>
    </div>
  );
}

function ProductStories() {
  const t = useT();
  const graphics = [<MonitoringGraphic key="m" />, <ReportGraphic key="r" />, <BriefingGraphic key="b" />];
  const indexes = ["02", "03", "04"];
  return (
    <div id="features" className="vn-story">
      {FEATURES.map((feature, index) => (
        <section key={feature.id} className={"vn-story__section vn-story--" + feature.id} data-public-reveal>
          <div className="vn-container vn-story__layout">
            <SectionHeading
              index={indexes[index]}
              label={index === 2 ? "Doctor briefing" : feature.label}
              title={index === 2 ? "Get the patient context before the next decision." : feature.title}
              description={index === 2 ? "Bring recent readings, report findings, pending reviews and follow-up tasks into a source-linked briefing for clinician review." : feature.description}
            />
            <div data-reveal>{graphics[index]}</div>
          </div>
        </section>
      ))}
    </div>
  );
}

function Workflow() {
  const t = useT();
  return (
    <section className="vn-section vn-workflow" id="workflow" data-public-reveal>
      <div className="vn-container">
        <SectionHeading index="05" label="Closed-loop care" title="Every alert has a next step."
          description="See who received an alert, who reviewed it, and whether the patient’s follow-up is still open." />
        <div className="vn-workflow__track">
          <svg className="vn-workflow__path" viewBox="0 0 1000 4" preserveAspectRatio="none" aria-hidden="true">
            <path data-draw d="M0 2H1000" fill="none" stroke="var(--medical-teal)" strokeWidth="1.4" />
          </svg>
          <ol className="vn-workflow__steps">
            {CARE_STEPS.map((step, index) => {
              const Icon = stepIcons[index];
              return <li key={step.title} data-reveal><span className="vn-workflow__icon"><Icon size={21} strokeWidth={1.7} /></span><h3>{t(step.title)}</h3><p>{t(step.description)}</p></li>;
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

function RoleSignal({ role }) {
  const shapes = {
    doctor: "M2 18h10l4-9 5 18 4-11 4 6h11",
    patient: "M2 20c9 0 9-10 18-10s9 10 18 10",
    nurse: "M2 19h12l3-7 4 14 4-9 3 4h12",
    admin: "M2 20h14V10h12v10h12M2 20h38M9 10V4h12v6",
  };
  return <svg className="vn-role-graphic" viewBox="0 0 42 26" fill="none" aria-hidden="true"><path d={shapes[role]} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function PortalPreviews() {
  const [selected, setSelected] = useState("doctor");
  const t = useT();
  const role = DEMO_ROLES.find((item) => item.id === selected);
  const RoleIcon = roleIcons[role.id];
  return (
    <section className="vn-portals vn-section" id="portals" data-public-reveal>
      <div className="vn-container">
        <SectionHeading index="06" label="Role-based workspaces" title="One care plan. A workspace for each role."
          description="Clinicians coordinate the next action. Patients can understand their reviewed results and see what’s scheduled." />
        <div className="vn-portals__grid">
          <div className="vn-role-switcher vn-role-cards" role="group" aria-label={t("Portal preview")}>
            {DEMO_ROLES.map((item) => {
              const Icon = roleIcons[item.id];
              return (
                <button key={item.id} type="button" data-role={item.id} aria-pressed={selected === item.id} onClick={() => setSelected(item.id)} className="vn-role-card">
                  <span className="vn-role-card__icon"><Icon size={22} strokeWidth={1.7} /></span>
                  <span className="vn-role-card__text"><strong>{t(item.title)}</strong><small>{t(item.label)}</small></span>
                  <RoleSignal role={item.id} />
                </button>
              );
            })}
          </div>
          <div className="vn-role-preview" aria-live="polite" aria-atomic="true">
            <span className="vn-role-preview__icon"><RoleIcon size={24} /></span>
            <h3>{t(role.label)}</h3>
            <p>{t(role.description)}</p>
            <ul>{role.details.map((item) => <li key={item}><Check size={16} />{t(item)}</li>)}</ul>
            <a href={'/demo?role=' + role.id} className="vn-role-preview__link">{t("Open {role} demo", { role: t(role.id) })} <ArrowUpRight size={16} /></a>
          </div>
        </div>
      </div>
    </section>
  );
}

function LanguageSection() {
  const t = useT();
  return (
    <section className="vn-section vn-about" id="language" data-public-reveal>
      <div className="vn-container vn-about__grid">
        <SectionHeading index="07" label="Accessibility & language" title="The same result, in a language that lands."
          description="Reviewed results keep their measured value and stated reference interval. Explanations are available in English and Kannada, and the interface labels which source produced them." />
        <div className="vn-language-panel" data-reveal>
          <div className="vn-language-panel__sample">
            <small className="vn-story__tag">Synthetic result</small>
            <strong>Hemoglobin · 10.8 g/dL</strong>
            <span>Reference interval 12–15.5 g/dL · Below range</span>
          </div>
          <div className="vn-language-panel__grid">
            <p lang="en">Hemoglobin is the protein in red blood cells that carries oxygen. This result is below the reference interval recorded for this test. Discuss it with your doctor.</p>
            <p lang="kn">ಹಿಮೋಗ್ಲೋಬಿನ್ ಕೆಂಪು ರಕ್ತಕಣಗಳಲ್ಲಿ ಆಮ್ಲಜನಕವನ್ನು ಸಾಗಿಸುವ ಪ್ರೋಟೀನ್. ಈ ಫಲಿತಾಂಶವು ದಾಖಲಿಸಿದ ಉಲ್ಲೇಖ ವ್ಯಾಪ್ತಿಗಿಂತ ಕಡಿಮೆ ಇದೆ. ನಿಮ್ಮ ವೈದ್ಯರೊಂದಿಗೆ ಚರ್ಚಿಸಿ.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function SafetyFaq() {
  const t = useT();
  const rows = [
    ["Explainable warnings", "Deterministic demo rules show the reading, source and time behind an alert.", Activity],
    ["Access by role", "The server checks access before returning patient records.", ShieldCheck],
    ["Grounded report explanations", "Report explanations cite the recorded values and stated reference intervals. The workspace labels the explanation source.", FileText],
    ["Workspace technology", "A React interface connects to a Node server and a local SQLite database. Report extraction keeps the original source available for review.", Network],
  ];
  return (
    <>
      <section className="vn-section vn-trust" id="safety" data-public-reveal>
        <div className="vn-container vn-trust__grid">
          <SectionHeading label="Safety & privacy" title="Clinical decisions stay with clinicians."
            description="VitaNexus AI is a hackathon prototype. Use synthetic records and sample reports only." />
          <div className="vn-trust__rows">
            {rows.map(([title, body, Icon]) => (
              <div key={title} data-reveal><Icon size={22} /><section><h3>{t(title)}</h3><p>{t(body)}</p></section></div>
            ))}
          </div>
        </div>
      </section>
      <section className="vn-section vn-faq" id="faq" data-public-reveal>
        <div className="vn-container vn-faq__grid">
          <SectionHeading label="FAQ" title="Common questions." />
          <div>
            {FAQ.map((item) => (
              <details key={item.title} className="vn-faq-item" data-reveal>
                <summary>{t(item.title)}<ChevronDown size={19} /></summary>
                <p>{t(item.description)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export default function Landing() {
  const scope = useRef(null);
  const t = useT();
  const headline = [t("Human Care."), t("Intelligent Technology.")];
  usePublicMotion(scope);
  return (
    <div className="vn-public" ref={scope}>
      <a className="vn-skip-link" href="#vn-main">Skip to content</a>
      <PublicHeader />
      <main id="vn-main">
        <section className="vn-hero">
          <AnimatedHealthcareBackground />
          <MedicalBackdrop variant="hero" />
          <div className="vn-container vn-hero__layout">
            <div className="vn-hero__content">
              <div data-hero-fade><TechnicalLabel index="VN" className="vn-hero__kicker">{t("Patient monitoring & care coordination")}</TechnicalLabel></div>
              <h1>
                {headline.map((line, index) => (
                  <span className="vn-hero__line" key={line}>
                    <span data-hero-line>{index === headline.length - 1 ? <em>{line}</em> : line + " "}</span>
                  </span>
                ))}
              </h1>
              <p className="vn-hero__support" data-hero-fade>{t("The future of connected healthcare.")}</p>
              <p data-hero-fade>{t("VitaNexus AI brings patient monitoring, medical report intelligence and coordinated clinical care into one platform.")}</p>
              <div className="vn-hero__buttons" data-hero-fade>
                <a className="vn-btn vn-btn--primary" href="/demo">{t("Explore Live Demo")} <ArrowUpRight size={17} /></a>
                <a className="vn-btn vn-btn--outline" href="#workflow">{t("How it works")} <ArrowRight size={17} /></a>
              </div>
              <a href="#workflow" className="vn-hero__note" data-hero-fade><span><ArrowDown size={14} /></span> {t("Monitor. Understand. Coordinate.")}</a>
            </div>
            <div className="vn-hero__art">
              <span className="medical-frame medical-frame--tl" data-hero-frame />
              <span className="medical-frame medical-frame--br" data-hero-frame />
              <HeartCore />
              <div className="vn-hero__console"><ClinicalPreview /></div>
            </div>
          </div>
        </section>
        <div className="vn-trust-strip">
          <div className="vn-container vn-trust-strip__inner">
            <span><ShieldCheck size={17} /> {t("Synthetic records only")}</span>
            <span><Languages size={17} /> {t("English & ಕನ್ನಡ")}</span>
            <span><ClipboardCheck size={17} /> {t("Clinician review")}</span>
            <span><Sparkles size={17} /> {t("Nexus Intelligence")}</span>
          </div>
        </div>
        <ChallengeSection />
        <ProductStories />
        <Workflow />
        <PortalPreviews />
        <LanguageSection />
        <SafetyFaq />
        <section className="vn-final vn-section" data-public-reveal>
          <MedicalBackdrop variant="hero" signal className="vn-final__backdrop" />
          <div className="vn-container" data-reveal>
            <span className="section-index"><b>08</b><span>{t("Enter the workspace")}</span></span>
            <Logo inverse />
            <h2>{t("See connected care in action.")}</h2>
            <div className="vn-hero__buttons"><a className="vn-btn vn-btn--primary" href="/demo">{t("Explore Demo")} <ArrowUpRight size={17} /></a><a className="vn-btn vn-btn--outline" href="#features">{t("Features")}</a></div>
          </div>
        </section>
      </main>
      <footer className="vn-footer">
        <div className="vn-container">
          <div className="vn-footer__top">
            <div><a href="/" aria-label={t("VitaNexus AI home")}><Logo inverse /></a><p>{t(BRAND.tagline)}</p></div>
            <nav aria-label={t("Footer navigation")}>
              <a href="#features">{t("Features")}</a>
              <a href="#workflow">{t("How it works")}</a>
              <a href="#safety">{t("Safety & privacy")}</a>
              <a href="/demo">{t("Open demo")} <ArrowUpRight size={14} /></a>
            </nav>
          </div>
          <div className="vn-footer__bottom"><span>{t(BRAND.disclaimer)}</span><span>{BRAND.event}</span></div>
        </div>
      </footer>
    </div>
  );
}

// Account access is intentionally out of scope for this prototype. This route
// renders the honest demo entry instead of a form that cannot authenticate.
export function AccountAccess() {
  return <DemoWorkspace notice />;
}

export function DemoWorkspace({ onLogin, error, pending, suggested, notice = true }) {
  const scope = useRef(null);
  const t = useT();
  const [launching, setLaunching] = useState("");
  usePublicMotion(scope);

  function choose(role, event) {
    if (pending) return;
    const card = event.currentTarget;
    setLaunching(role);
    if (!systemReduced()) {
      gsap.timeline()
        .to(card, { scale: 1.02, duration: 0.16, ease: "power2.out" })
        .to(card, { scale: 0.995, duration: 0.14, ease: "power2.inOut" });
    }
    onLogin(role);
  }

  return (
    <div className="vn-public vn-login vn-demo" ref={scope}>
      <main className="vn-login__main">
        <MedicalBackdrop variant="hero" className="vn-demo__backdrop" />
        <a href="/" className="vn-login__back"><ArrowLeft size={16} /> {t("Back to VitaNexus AI")}</a>
        <div className="vn-login__content" data-hero-fade>
          <Logo />
          <div className="vn-section-heading">
            <span className="section-index"><b>VN</b><span>{t("Demo access")}</span></span>
            <h1>{t("Choose your workspace.")}</h1>
            <p>{t("Enter as a fictional user to explore the roles in the VitaNexus AI demo. No account is needed.")}</p>
          </div>
          {notice && <p className="vn-demo__notice">{t("Account access is not enabled in this prototype. Choose a demo workspace to continue.")}</p>}
          <div className="vn-login__roles" aria-busy={Boolean(pending)}>
            {DEMO_ROLES.map((role) => {
              const Icon = roleIcons[role.id];
              return (
                <button className="vn-login-role vn-login__role" data-role={role.id} data-selected={pending === role.id || launching === role.id} data-suggested={suggested === role.id}
                  type="button" key={role.id} onClick={(event) => choose(role.id, event)} disabled={Boolean(pending)}>
                  <span className="vn-login-role__icon"><Icon size={29} strokeWidth={1.65} /></span>
                  <span><strong>{t(role.title)}</strong><small>{t(role.label)}</small></span>
                  <span className="vn-card-description">{t(role.description)}</span>
                  <RoleSignal role={role.id} />
                  <ArrowUpRight className="vn-card-arrow" size={19} />
                </button>
              );
            })}
          </div>
          {pending && <p role="status">{t("Opening workspace…")}</p>}
          {error && <p className="vn-form-error" role="alert">{error}</p>}
          <p className="vn-login__disclaimer"><ShieldCheck size={17} /> {t(BRAND.disclaimer)}</p>
        </div>
      </main>
      <AccountVisual />
    </div>
  );
}

function AccountVisual() {
  const t = useT();
  return (
    <aside className="vn-login__visual" aria-label={t("Care coordination")}>
      <MedicalBackdrop variant="hero" />
      <div className="vn-login__visual-content" data-hero-fade>
        <p className="vn-eyebrow"><i /> {t("Connected care workflow")}</p>
        <h2>{t("From monitoring to follow-up.")}</h2>
        <div className="vn-login__track" aria-hidden="true"><Activity /><i /><FileText /><i /><CalendarDays /></div>
        <p>{t("Follow a patient’s progress across the doctor, patient and nurse workspaces.")}</p>
      </div>
      <HeartCore className="vn-account-heart" label={t("CONTINUOUS SIGNAL")} />
      <span className="vn-login__event">{BRAND.event}</span>
    </aside>
  );
}
