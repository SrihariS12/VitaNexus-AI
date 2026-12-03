import { useEffect } from 'react';

/*
 * One shared director for every continuous decorative surface.
 *
 * It never animates anything itself. It marks observed surfaces as on/off so
 * CSS animation-play-state can pause them offscreen, and pauses the whole
 * environment while the browser tab is hidden. Real monitoring data is never
 * affected: only decorative layers read these attributes.
 */
export function useAmbientDirector(route) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const root = document.documentElement;
    const observed = new WeakSet();
    let observer = null;

    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          entry.target.dataset.ambient = entry.isIntersecting ? 'on' : 'off';
        }
      }, { rootMargin: '140px 0px', threshold: 0.01 });
    }

    function scan() {
      const nodes = document.querySelectorAll(
        '[data-clinical-surface], .metric, [data-ambient-panel], ' +
        '.vn-public .vn-challenge, .vn-public .vn-story__section, .vn-public .vn-role-preview, ' +
        '.vn-public .vn-language-panel, .vn-public .vn-faq-item, .vn-public .vn-login-role'
      );
      for (const node of nodes) {
        if (observed.has(node)) continue;
        observed.add(node);
        node.dataset.ambient = 'on';
        observer?.observe(node);
      }
    }

    function visibility() {
      root.dataset.ambient = document.hidden ? 'paused' : 'running';
    }

    scan();
    visibility();
    let frame = 0;
    const mutation = typeof MutationObserver !== 'undefined'
      ? new MutationObserver(() => {
        if (frame) return;
        frame = requestAnimationFrame(() => { frame = 0; scan(); });
      })
      : null;
    mutation?.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('visibilitychange', visibility);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      mutation?.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      delete root.dataset.ambient;
    };
  }, [route]);
}
