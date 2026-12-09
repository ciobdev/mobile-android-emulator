# Matrix Runner / DESIGN
## Public homepage — Stitch redesign
The homepage is an installation funnel for the local Android emulator. Keep the approved split: direct copy and setup CTA on the left, an example app inside a recognizable emulator frame on the right. On mobile: heading, CTA, example, setup steps, requirements, FAQ. One accent and no claim about hosted devices, account pairing or GitHub import. Sample captions should name the app, not apologize for the design.

Homepage CSS owns its graphite/amber colors; account/workspace themes are not redefined. Keep visible keyboard focus, 44px main controls, Romanian/English copy, real guide/help/account routes, legal links and no horizontal page scroll at 320px. The Brew Notes example is local HTML/CSS and an independent module; it does not talk to Firebase, GitHub or the emulator.

### Later: replace the example with real capture
- Record 12–20 seconds of a sample APK you own actually running in the local emulator: application screen → touch one item → detail → back. Crop to the emulator view. Remove tokens, private URLs, account names and desktop notifications. No background music is needed.
- Preserve the surrounding emulator card, sizing and heading; replace only the sample stage. Use an owned still as poster and a same-origin optimized MP4; no autoplay with audio. Provide a short accessible description and retain a useful visual if video loading fails.
- This PR contains no video and does not change hosting, authentication or repository imports.

## Previous design notes
### Atmosphere
A technical control room made legible: neutral graphite, a precise schematic, asymmetric two-column split. Density 5, variance 6, motion 2. A small inline geometric module in the headline acts as punctuation, not ornament. No gradients or emojis.
## Colors
Start from kiln charcoal #151619 (canvas), #202226 (raised preview), #303339 (dividers), #F4F4F2 (ink), #B9BBBE (muted copy). Propose a NEW accessible single accent with saturation below 80%, in muted amber or yellow-green. Include explicit hex for surface, stroke, muted text, button ink and focus. No pure black, neon or purple.
## Type
Geist or Space Grotesk display with tighter spacing; Geist or DM Sans labels/body, readable 65ch lines; Geist Mono technical metadata. No Inter or serif. Fluid headline and 1rem body.
## Components
One primary action (preview access). Native inputs, visible labels/errors/status, consistent line icons drawn from a 24-unit grid. Never represent a capability as already available if it is in progress. Dashboard is an illustrative preview, not a live feed. Highlight browser-based mobile viewport alongside multi-repository test orchestration. Public account only sees project status and optional request for information.
## Layout and motion
Grid, left aligned headline, 44px targets, 320px no-overflow, stack below 768px. Calm transforms and opacity only, respect reduced motion. No generic three-card row or fake stats. Include footer for privacy, cookies and terms.

## Stitch result: Graphite Telemetry
Stitch project 4503983008543234758, desktop design board 15eb4aac7536439cadc6afa92115ccd7.
The final color roles are canvas #151619, raised #202226, dividers #303339, ink #F4F4F2, muted #B9BBBE and amber #D4A359 with #151619 ink. Use one accent and the calm motion system. Typography direction: Space Grotesk display, DM Sans body, Geist Mono technical labels. Do not fetch design-generated scripts or remote images.
