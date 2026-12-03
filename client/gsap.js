import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, ScrollTrigger, Flip);

// Exposed only as a diagnostic hook for the browser verification suite.
if (typeof window !== 'undefined') {
  window.__vitaGSAP = { gsap, ScrollTrigger, Flip, version: gsap.version };
}

export { gsap, ScrollTrigger, Flip, useGSAP };
