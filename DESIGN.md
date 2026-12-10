# Pomelo — light pixel identity / v1

Selected direction: I, the listening seed. Pomelo is a small, attentive companion for spoken design critique. A thought becomes a reviewed comment in its intended place.

## Brand assets
- `assets/pomelo-seed.svg`: original implementation of the chosen concept, stepped hollow seed, two square eyes, single asymmetric leaf, three sound ticks. The generated exploration was a mood reference; this is editable vector artwork.
- `assets/pomelo-{comment,settings,layer,waveform,stop,sparkle}.svg`: crisp pixel-outline utility icons.
- `assets/pomelo-tokens.css`: canonical palette. The plugin and helper embed these tokens to keep their self-contained deployment working. Synchronize embedded copies when editing the tokens.
- `brand-guide.html`: standalone visual guide, including a compact-mode design specimen.

## Color
Primary lime #70D600, ink #323632, paper #FAFAF8, white #FFFFFF, border #E4E8E0, muted #626B60, link #3C7010, wash #F1F8E9. Lime is for fills, leaves, sound marks and active-state accents. Use dark ink on lime; never white text on lime or lime small text on white. Dark mode uses separate neutral tokens.

## Shape and type
Use thin stepped outlines and hollow forms. No thick filled P logos, heavy typography, gradients, large green panels or decorative shadows. Logo renders at 32×40 or integer multiples; do not squash it. Icons use a 32px grid and 1px stepped outlines: articulated gear teeth, rounded-step speech bubble, layered selection corners, and lime sparkle details. Prefer 32px in specimens and 24px in controls; do not compress these detailed outlines into 16px. Keep Stop as a recognizable simple square. UI uses system sans serif at 12–16px, normal/medium weight; titles 24–36px normal weight. Mono is for short metadata and numbers only. Pixel fonts are not for transcripts. Spacing uses 4/8/12/16/24/32px; input radius 5px, panel radius 8px. Give icons accessible names and visible focus rings.

## Interface hierarchy
Plugin is the main workspace; browser is microphone companion. One active task per screen. Settings behind a gear. Current selection is live, but reviewed comment target is frozen. Preserve original speech and explicitly apply optional AI wording. Never auto-publish.

## Compact-mode target design
80px content width in the implemented compact mode (reference SVG was 64px). Group waveform and square Stop on top; divider; comment icon with small count below; quiet settings icon at bottom. No visible Listening or Stop words in compact mode, but accessible state text and control names remain. Figma owns the title bar. Review expands the same plugin; Collapse only changes size. Stop must stop actual helper capture and wait for acknowledgement. Restart capture is requested from Figma but can still require a browser gesture.
Compact mode is implemented using authenticated resize messages (80×190 / 480×760). A header collapse control enters it; the comment/count control expands without discarding drafts. New notes received while compact get a lime badge. Stop goes through the local helper control channel; only stopped capture state confirms it. Figma can request start on one helper tab. Consent must be checked there first; the browser may still require direct permission interaction. Native Figma chrome remains. The brand-guide specimen is static; actual live verification is separate.

## Truthful states
Connection is not recording. Listening is driven by audio-start and fresh heartbeats. The drawn waveform is a status symbol, not measured amplitude. Unknown/expired status must not look live. Reduced-motion users see a static indication. Success is shown only after an actual response. Never expose or persist credentials.

## Review confirmation
There is no additional checkbox. Explicit Post comment is the final confirmation; original/target remain visible, and AI never posts automatically.
