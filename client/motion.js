import { useLayoutEffect, useRef } from 'react';
import { MOTION } from './brand.js';
import { reducedMotion as reduce } from './preferences.js';
import { gsap, Flip, ScrollTrigger, useGSAP } from './gsap.js';

// Workspace entrance: masked heading, supporting copy, metric stagger, then
// content panels. Runs once per routed page, never on a monitoring poll.
export function useRouteEntrance(scope, route) {
  useGSAP(() => {
    const root = scope.current;
    if (!root || reduce()) return;
    const lines = [...root.querySelectorAll('.page-heading__line')];
    const copy = [...root.querySelectorAll('.page-heading .eyebrow, .page-heading > div > p:not(.eyebrow)')];
    const metrics = [...root.querySelectorAll('.metric-grid > *, .vital-grid > .metric')];
    const panels = [...new Set(root.querySelectorAll(
      '.overview-grid > .panel, .dashboard-grid > .panel, .monitor-body > .monitor-canvas, ' +
      '.monitor-controls > .panel, .report-layout > *, .journey-panel, .stack > .panel:not(.alert-panel)'
    ))];
    const actions = [...root.querySelectorAll('.heading-actions > *')];
    const sweep = root.querySelector('.route-sweep');
    if (!lines.length && !metrics.length && !panels.length && !sweep) return;
    const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (sweep) timeline.fromTo(sweep, { xPercent: -130, opacity: 0 }, {
      xPercent: 145, opacity: 0.65, duration: 0.62, ease: 'power2.inOut',
      onComplete: () => gsap.set(sweep, { opacity: 0 }),
    }, 0);
    if (lines.length) timeline.from(lines, { yPercent: 112, duration: 0.56, stagger: 0.06, clearProps: 'transform,opacity' }, 0);
    if (copy.length) timeline.from(copy, { y: 10, opacity: 0, duration: 0.4, stagger: 0.05, clearProps: 'transform,opacity' }, 0.08);
    if (metrics.length) timeline.from(metrics, { y: 20, opacity: 0, scale: 0.985, duration: 0.46, stagger: 0.055, clearProps: 'transform,opacity' }, 0.16);
    if (actions.length) timeline.from(actions, { y: 10, opacity: 0, duration: 0.34, stagger: 0.045, clearProps: 'transform,opacity' }, 0.18);
    if (panels.length) timeline.from(panels, { y: 26, opacity: 0, duration: 0.5, stagger: 0.05, clearProps: 'transform,opacity' }, 0.24);
  }, { scope, dependencies: [route] });
}

// Flip-based reorder for the priority queue: capture the previous layout, let
// React commit the new order, then animate the difference.
export function useReorder(scope, signature) {
  const previous = useRef(null);
  useGSAP(() => {
    const root = scope.current;
    if (!root) return;
    const elements = [...root.querySelectorAll('[data-motion-key]')];
    if (!elements.length) { previous.current = null; return; }
    const state = Flip.getState(elements);
    if (previous.current && !reduce()) {
      Flip.from(previous.current, { duration: 0.44, ease: 'power3.out', absolute: true, simple: true });
    }
    previous.current = state;
  }, { scope, dependencies: [signature] });
}

// Scroll-linked section assembly for the continuous clinical dashboard.
export function useSectionReveals(scope, enabled) {
  useGSAP(() => {
    const root = scope.current;
    if (!enabled || !root || reduce()) return;
    const sections = [...root.querySelectorAll('[data-section-reveal]')];
    if (!sections.length) return;
    const timelines = sections.map((section) => {
      const children = [...section.querySelectorAll('.command-section__intro > *, .command-section__preview > *')];
      const rule = section.querySelector('.command-section__rule');
      const timeline = gsap.timeline({
        defaults: { ease: 'power3.out' },
        scrollTrigger: { trigger: section, start: 'top 92%', once: true },
      });
      timeline.from(section, { y: 32, opacity: 0.4, duration: 0.55 });
      if (rule) timeline.from(rule, { scaleX: 0, transformOrigin: 'left center', duration: 0.62 }, 0.02);
      if (children.length) timeline.from(children, { y: 16, opacity: 0, duration: 0.4, stagger: 0.045 }, 0.06);
      return timeline;
    });
    ScrollTrigger.refresh();
    return () => timelines.forEach((timeline) => {
      timeline.scrollTrigger?.kill();
      timeline.kill();
    });
  }, { scope, dependencies: [enabled] });
}

// Small helper for components that want a scoped one-off timeline.
export function useScopedTimeline(scope, build, dependencies = []) {
  useGSAP(() => {
    if (reduce()) return;
    const context = gsap.context(build, scope);
    return () => context.revert();
  }, { scope, dependencies });
}

export { useLayoutEffect };
