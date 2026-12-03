import React from 'react';

/*
 * Reusable animated clinical surface.
 *
 * Layer A  material     — base tint and directional light (CSS)
 * Layer B  grid         — precision measurement texture (CSS)
 * Layer C  schematic    — purpose-specific medical motion family (CSS)
 * Layer D  signal       — optional ECG instrument trace (SVG, ecg only)
 * Layer E  scan         — travelling clinical illumination (CSS)
 * Layer F  frame        — technical border and corner framing (CSS)
 *
 * Every layer is decorative, hidden from assistive technology and never
 * accepts pointer events, so it can sit behind readable clinical content.
 */
export const SURFACE_VARIANTS = [
  'grid', 'ecg', 'oxygen', 'thermal', 'document', 'network',
  'anatomy', 'workflow', 'timeline', 'analytics', 'illumination', 'alert',
];

const ECG_PATH =
  'M0 54 H52 Q60 54 66 48 Q73 38 80 54 H118 L127 54 L136 18 L146 90 L156 54 ' +
  'H208 Q216 54 222 44 Q230 31 238 54 H302 L311 54 L318 34 L326 54 H720';

export function ClinicalSurface({ variant = 'grid', intensity = 'normal', className = '' }) {
  const kind = SURFACE_VARIANTS.includes(variant) ? variant : 'grid';
  return (
    <div className={`clinical-surface clinical-surface--${kind} clinical-surface--${intensity} ${className}`} aria-hidden="true" data-clinical-surface data-variant={kind}>
      <span className="clinical-surface__material" />
      <span className="clinical-surface__grid" />
      <span className="clinical-surface__schematic" />
      {kind === 'ecg' && (
        <svg className="clinical-surface__signal" viewBox="0 0 1440 108" preserveAspectRatio="none">
          <g data-surface-ecg>
            <path d={ECG_PATH} className="clinical-surface__trace clinical-surface__trace--ghost" />
            <path d={ECG_PATH} className="clinical-surface__trace" />
            <path d={ECG_PATH} className="clinical-surface__trace clinical-surface__trace--ghost" transform="translate(720 0)" />
            <path d={ECG_PATH} className="clinical-surface__trace" transform="translate(720 0)" />
          </g>
        </svg>
      )}
      <span className="clinical-surface__scan" />
      <span className="clinical-surface__frame" />
    </div>
  );
}

// Map a panel's semantic class/title onto a motion family. The result is only
// decorative; it never carries clinical meaning.
export function surfaceVariantFor(className = '', title = '') {
  const key = String(className + ' ' + title).toLowerCase();
  const rules = [
    ['monitor', 'ecg'], ['vital', 'ecg'], ['pulse', 'ecg'], ['trend', 'ecg'],
    ['priority', 'workflow'], ['task', 'workflow'], ['workflow', 'workflow'],
    ['report', 'document'], ['document', 'document'], ['source', 'document'], ['handover', 'document'],
    ['brief', 'network'], ['intelligence', 'network'], ['nexus', 'network'],
    ['appointment', 'timeline'], ['calendar', 'timeline'], ['upcoming', 'timeline'], ['schedule', 'timeline'], ['timeline', 'timeline'],
    ['alert', 'alert'],
    ['oxygen', 'oxygen'], ['respir', 'oxygen'],
    ['temp', 'thermal'],
    ['anatomy', 'anatomy'], ['patient', 'anatomy'],
    ['analytic', 'analytics'], ['metric', 'analytics'], ['admin', 'analytics'],
    ['setting', 'illumination'], ['profile', 'illumination'], ['history', 'illumination'], ['activity', 'illumination'],
  ];
  for (const [needle, variant] of rules) {
    if (key.includes(needle)) return variant;
  }
  return 'grid';
}
