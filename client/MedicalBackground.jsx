import React, { useEffect, useId, useRef, useState } from 'react';
import { usePreferences } from './preferences.js';
import { gsap, useGSAP } from './gsap.js';

export const ECG_SEGMENT = 360;
const ECG_PATH =
  'M0 74 H44 Q52 74 57 68 Q63 58 70 74 H94 L103 74 L111 36 L119 110 L127 74 H166 ' +
  'Q174 74 179 65 Q186 52 194 74 H250 L258 74 L264 55 L270 74 H360';

function prefersSystemReduced() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// Shared, scoped, self-cleaning continuous waveform motion.
export function useSignalMotion(scope, { active = true, duration = 3, paused = false } = {}) {
  const { motion } = usePreferences();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = scope.current;
    if (!node || typeof IntersectionObserver === 'undefined') { setVisible(true); return; }
    const observer = new IntersectionObserver((entries) => setVisible(entries.some((entry) => entry.isIntersecting)), { threshold: 0.02 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [scope]);

  useGSAP(() => {
    const root = scope.current;
    if (!root || !active || paused || !motion || prefersSystemReduced() || !visible) return;
    const tracks = [...root.querySelectorAll('[data-ecg-track]')];
    if (!tracks.length) return;
    const tweens = tracks.map((track, index) => {
      const segment = Number(track.dataset.ecgSegment) || ECG_SEGMENT;
      gsap.set(track, { x: 0 });
      return gsap.to(track, { x: -segment, duration: duration + index * 0.55, ease: 'none', repeat: -1 });
    });
    return () => tweens.forEach((tween) => tween.kill());
  }, { scope, dependencies: [active, paused, motion, visible, duration] });
}

export function EcgTrack({ copies = 4, className = '' }) {
  return (
    <g className={className} data-ecg-track data-ecg-segment={ECG_SEGMENT}>
      {Array.from({ length: copies }, (_, index) => (
        <g key={index} transform={`translate(${index * ECG_SEGMENT} 0)`}>
          <path className="medical-ecg__ghost" d={ECG_PATH} />
          <path className="medical-ecg__line heart-core__trace" d={ECG_PATH} />
        </g>
      ))}
    </g>
  );
}

export function MedicalBackdrop({ variant = 'workspace', signal = true, className = '', intensity = 'normal' }) {
  const ref = useRef(null);
  const id = useId().replace(/:/g, '');
  useSignalMotion(ref, { active: signal, duration: variant === 'hero' ? 2.6 : 3.8 });

  return (
    <div ref={ref} className={`medical-backdrop medical-backdrop--${variant} medical-backdrop--${intensity} ${className}`} aria-hidden="true" data-medical-backdrop>
      <svg className="medical-backdrop__grid" preserveAspectRatio="none">
        <defs>
          <pattern id={id + 'minor'} width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M12 0H0V12" className="medical-grid__minor" fill="none" />
          </pattern>
          <pattern id={id + 'major'} width="60" height="60" patternUnits="userSpaceOnUse">
            <rect width="60" height="60" fill={`url(#${id}minor)`} />
            <path d="M60 0H0V60" className="medical-grid__major" fill="none" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}major)`} />
      </svg>
      <div className="medical-backdrop__wash" />
      {signal && (
        <svg className="medical-backdrop__signal" viewBox="0 0 1440 150" preserveAspectRatio="none">
          <EcgTrack copies={5} />
        </svg>
      )}
      <div className="medical-backdrop__scan" />
      <span className="medical-frame medical-frame--tl" />
      <span className="medical-frame medical-frame--tr" />
      <span className="medical-frame medical-frame--bl" />
      <span className="medical-frame medical-frame--br" />
      <span className="medical-measure medical-measure--top" />
      <span className="medical-measure medical-measure--bottom" />
      <span className="medical-measure medical-measure--left" />
      <span className="medical-measure medical-measure--right" />
    </div>
  );
}

export function MedicalGrid({ className = '', dense = false }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={'medical-grid ' + (dense ? 'medical-grid--dense ' : '') + className} aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <pattern id={id + 'minor'} width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M12 0H0V12" className="medical-grid__minor" fill="none" />
        </pattern>
        <pattern id={id + 'major'} width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="60" height="60" fill={`url(#${id}minor)`} />
          <path d="M60 0H0V60" className="medical-grid__major" fill="none" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id}major)`} />
    </svg>
  );
}

export function SignalPath({ className = '', copies = 2 }) {
  const ref = useRef(null);
  useSignalMotion(ref, { duration: 3.2 });
  return (
    <svg ref={ref} className={'signal-path ' + className} viewBox="0 0 720 120" preserveAspectRatio="none" aria-hidden="true">
      <EcgTrack copies={copies} />
    </svg>
  );
}

const CIRCUITS = {
  doctor: {
    primary: 'M-40 720 H240 L300 660 H620 L680 600 H1040 L1100 540 H1480',
    secondary: 'M-40 240 H180 L240 300 H560 L620 360 H980 L1040 300 H1300',
  },
  nurse: {
    primary: 'M-40 700 H220 L280 640 H500 L560 700 H820 L880 640 H1120 L1180 700 H1480',
    secondary: 'M-40 300 H260 L320 360 H600 L660 300 H960 L1020 360 H1320',
  },
  patient: {
    primary: 'M-40 760 C180 760 220 700 420 700 S700 620 900 620 1180 680 1480 640',
    secondary: 'M-40 280 C220 300 260 220 520 240 S900 320 1180 260 1360 220 1480 240',
  },
  admin: {
    primary: 'M-40 740 H180 V660 H420 V580 H700 V500 H980 V420 H1240 V340 H1480',
    secondary: 'M-40 260 H320 V340 H640 V260 H960 V340 H1480',
  },
};

// Persistent clinical environment for the signed-in application. Sits behind
// every workspace page, stays fixed while content scrolls, and never accepts
// pointer events.
export function WorkspaceBackdrop({ role = 'doctor', page = '' }) {
  const ref = useRef(null);
  const paths = CIRCUITS[role] || CIRCUITS.doctor;
  const variant = role === 'patient' ? 'patient' : role === 'admin' ? 'admin' : role === 'nurse' ? 'nurse' : 'workspace';
  useSignalMotion(ref, { duration: 4.4 });
  return (
    <div ref={ref} className={'workspace-backdrop workspace-backdrop--' + role} data-page={page} aria-hidden="true">
      <MedicalBackdrop variant={variant} signal intensity="rich" />
      <svg className="workspace-circuit" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <path className="workspace-circuit__base" d={paths.primary} />
        <path className="workspace-circuit__base workspace-circuit__base--soft" d={paths.secondary} />
        <path className="workspace-circuit__pulse" d={paths.primary} pathLength="1" />
        <path className="workspace-circuit__pulse workspace-circuit__pulse--slow" d={paths.secondary} pathLength="1" />
      </svg>
      <span className="workspace-backdrop__cross workspace-backdrop__cross--a" />
      <span className="workspace-backdrop__cross workspace-backdrop__cross--b" />
      <span className="workspace-backdrop__cross workspace-backdrop__cross--c" />
    </div>
  );
}

export function TechnicalLabel({ index, children, className = '' }) {
  return (
    <span className={'technical-label ' + className}>
      {index != null && <b aria-hidden="true">{index}</b>}
      <span>{children}</span>
    </span>
  );
}
