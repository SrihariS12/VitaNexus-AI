import React, { useEffect, useId, useRef, useState } from 'react';
import { usePreferences } from './preferences.js';
import { gsap, useGSAP } from './gsap.js';
import { EcgTrack, MedicalGrid, useSignalMotion } from './MedicalBackground.jsx';

function systemReduced() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// Ambient layer retained as a suppressed secondary glow. The medical grid and
// waveform carry the identity; these lights only lift the paper surface.
export function AnimatedHealthcareBackground() {
  const ref = useRef(null);
  const { motion } = usePreferences();
  const [visible, setVisible] = useState(false);
  const [foreground, setForeground] = useState(typeof document === 'undefined' ? true : !document.hidden);

  useEffect(() => {
    const node = ref.current;
    const observer = new IntersectionObserver((entries) => setVisible(entries.some((entry) => entry.isIntersecting)), { threshold: 0.01 });
    if (node) observer.observe(node);
    function update() { setForeground(!document.hidden); }
    document.addEventListener('visibilitychange', update);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);

  const playing = motion && visible && foreground && !systemReduced();

  useGSAP(() => {
    if (!playing) return;
    const lights = ref.current.querySelectorAll('.health-ambient__light');
    const tweens = [...lights].map((light, index) => gsap.to(light, {
      x: index ? -18 : 22,
      y: index ? 12 : -10,
      duration: 7 + index * 1.5,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
    }));
    return () => tweens.forEach((tween) => tween.kill());
  }, { scope: ref, dependencies: [playing] });

  return (
    <div ref={ref} className="health-ambient" data-playing={playing} aria-hidden="true">
      <MedicalGrid className="health-ambient__grid" />
      <div className="health-ambient__light health-ambient__light--cyan" />
      <div className="health-ambient__light health-ambient__light--mint" />
      <div className="health-ambient__scan" />
      <span className="health-ambient__tick" />
    </div>
  );
}

// The signature monitor plate: graph paper, technical frame and a seamlessly
// travelling ECG-inspired signal. Decorative only, never a vital chart.
export function HeartCore({ className = '', label = 'CONTINUOUS SIGNAL' }) {
  const ref = useRef(null);
  const id = useId().replace(/:/g, '');
  useSignalMotion(ref, { duration: 3.1 });

  return (
    <svg ref={ref} className={'heart-core ' + className} viewBox="0 0 720 248" fill="none" aria-hidden="true">
      <defs>
        <pattern id={id + 'minor'} width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M12 0H0V12" className="heart-core__grid-minor" fill="none" />
        </pattern>
        <pattern id={id + 'major'} width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="60" height="60" fill={`url(#${id}minor)`} />
          <path d="M60 0H0V60" className="heart-core__grid-major" fill="none" />
        </pattern>
        <clipPath id={id + 'clip'}>
          <rect x="18" y="86" width="684" height="112" rx="4" />
        </clipPath>
        <linearGradient id={id + 'fade'} x1="0" x2="1">
          <stop offset="0" stopColor="var(--medical-grid-bg, #f9fcfd)" stopOpacity=".95" />
          <stop offset=".09" stopColor="var(--medical-grid-bg, #f9fcfd)" stopOpacity="0" />
          <stop offset=".91" stopColor="var(--medical-grid-bg, #f9fcfd)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--medical-grid-bg, #f9fcfd)" stopOpacity=".95" />
        </linearGradient>
      </defs>

      <rect x="9" y="9" width="702" height="230" rx="16" className="heart-core__panel" />
      <rect x="9" y="9" width="702" height="230" rx="16" fill={`url(#${id}major)`} clipPath={`url(#${id}clip)`} opacity=".9" />
      <rect x="9" y="9" width="702" height="230" rx="16" fill={`url(#${id}major)`} opacity=".55" />

      <g className="heart-core__chrome">
        <path d="M24 34h18M24 34v18M696 34h-18M696 34v18M24 214h18M24 214v-18M696 214h-18M696 214v-18" />
        <text x="52" y="32">LEAD II</text>
        <text x="668" y="32" textAnchor="end">SYNTHETIC</text>
        <text x="52" y="222">{label}</text>
        <text x="668" y="222" textAnchor="end">25 mm/s</text>
      </g>

      <g clipPath={`url(#${id}clip)`}>
        <line x1="18" y1="144" x2="702" y2="144" className="heart-core__baseline" />
        <line x1="18" y1="116" x2="702" y2="116" className="heart-core__baseline heart-core__baseline--soft" />
        <line x1="18" y1="172" x2="702" y2="172" className="heart-core__baseline heart-core__baseline--soft" />
        <g transform="translate(0 70)"><EcgTrack copies={3} /></g>
        <rect x="18" y="86" width="684" height="112" fill={`url(#${id}fade)`} />
        <rect className="heart-core__scan" x="18" y="86" width="2" height="112" />
      </g>

      <g className="heart-core__readout">
        <text x="52" y="74" className="heart-core__value">72</text>
        <text x="86" y="74" className="heart-core__unit">BPM</text>
        <text x="668" y="74" textAnchor="end" className="heart-core__status">● SIGNAL ACTIVE</text>
      </g>
    </svg>
  );
}

export { MedicalGrid };
