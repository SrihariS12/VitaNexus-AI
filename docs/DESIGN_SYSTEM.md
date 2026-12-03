# VitaNexus AI design system

**Art direction** — An enterprise clinical intelligence environment. The public site establishes the ice-blue medical identity with technical grids, instrument plates and evidence-backed product previews. Every signed-in workspace continues the same environment: layered clinical materials, precision borders, continuous ambient motion and restrained depth. The interface should read as a precision instrument, not a generic dashboard.

**Brand** — Calm, factual and reassuring. Monitor. Understand. Coordinate. Use the original heart, pulse and connected-node symbol. Real examples use synthetic data labels and operational statuses always have text.

**Core palette** — Glacier `#DCEAF3`, medical steel `#BCD1E0`, slate blue `#7899B0`, clinical ice `#E4F1F8`, deep navy `#163449`, medical graphite `#263F50`, clinical teal `#087F85`, muted cyan `#79C5D0`, technical border `#9BBACD`, dark clinical accent `#102A3D`. Status red and amber are reserved for clinical warnings; decorative ambient motion uses teal, blue and cyan only.

**Materials** — Panels are tinted clinical glass over ice-blue gradients: a directional white highlight, a low-contrast measurement grid, a purpose-specific schematic, a travelling scan, and a technical corner frame. Near-white is reserved for dense report text where readability matters. Dark theme preserves the same language with quieter materials.

**Typography** — Plus Jakarta Sans for Latin headings, Inter for Latin body text and Noto Sans Kannada with Nirmala UI/Tunga fallbacks. Kannada disables Latin-style letter spacing and uppercase transforms, uses taller line heights and wraps rather than clips. Use tabular numbers for vital readings and visible units next to values.

**Living surface system** — `client/ClinicalSurface.jsx` owns seven layers: material, static precision texture, continuous ambient motion, purpose-specific medical schematic, optional ECG instrument trace, technical frame and foreground content. Motion families: grid, ECG, oxygen ring, thermal flow, document scan, intelligence network, anatomy wireframe, care workflow, timeline, analytics, illumination and alert illumination. Each major `Panel` receives an inferred family through `client/shared.jsx`; `client/Ambient.jsx` pauses decorative layers offscreen and when the tab is hidden.

**Motion contract** — Entrance choreography and route sweeps use GSAP timelines (150–300 ms ordinary, 350–650 ms workspace changes). Ambient loops are multi-second CSS transform/opacity animations. Continuous motion must never require hover. `prefers-reduced-motion` and the saved decorative-motion preference disable nonessential animation while live monitoring data continues to update.

**Layout and interaction** — One primary action per panel, 4/8 spacing rhythm, native form labels and dialogs, visible keyboard focus, status text in addition to colour and responsive tables. Directly label chart series and provide underlying readings. Charts show only recorded values, units, timestamps and configured demonstration thresholds. Alerts render immediately; decorative surfaces never accept pointer events.

**Intelligence transparency** — Nexus Intelligence labels each output by the path that produced it: a verified live model response, a rule-based response, or provider-unavailable. Numeric comparisons, alert scores, risk status and workflow stages remain deterministic. No fake confidence percentages, token counters or live-AI badges are displayed.

**Skill application** — Frontend Design informed the editorial clinical hierarchy and the living material system. GSAP guidance informs scoped timelines, transform-first animation, cleanup and reduced motion. Brand, Design System and UI Styling informed the three-layer tokens and accessible controls.
