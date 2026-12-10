# Here work log

Dates/times below use America/New_York.

- Continuation started: approximately 2026-12-08 22:58.
- Invitation receipt: user reports December 2 around 22:00. Seven days implies December 9 around 22:00 if the same time zone; exact email deadline/time zone not independently verified.
- Brief timebox carried from prior chat: maximum 3 hours. User now intends about 5 hours. Keep these distinct; do not claim compliance with the original timebox after exceeding it.
- Prior hands-on time: unknown. Total remaining time cannot yet be computed.
- This continuation, through 23:08: approximately 10 minutes. User's 5-hour budget remaining is 5 hours minus prior time minus this continuation; original 3-hour remaining is 3 hours minus both.

## Implemented and checked

- Preserved original files in /private/tmp/here-original-20261209 before editing.
- UI session handshake retries, acknowledgement/transport display, receiver accepts host-forwarded source identity and validates session. User confirmed Received # after bridge-02.
- Nearest-frame relative anchors using inverse transforms; unsupported anchors blocked.
- Local browser speech helper with explicit consent/start/stop, real Web Speech APIs, in-memory authenticated bridge, bounded and validated timestamped segments.
- Selection-history matching, ambiguity handling, editable transcript drafts, explicit reviewed target, manual native-comment posting.
- Build/lint and 15 tests passed. HTTP bridge test uses loopback and clearly synthetic fixtures, not audio evidence.
- Chrome helper loaded, microphone off. Server running in the current chat's terminal session.

## Still to verify / implement

1. Different layer selections update live (initial acknowledgement confirmed).
2. User-entered local PAT: real comment creation AND correct frame pin, then nested/rotated layer placement.
3. Actual Figma localhost polling and actual consenting browser speech; error/stop paths in live host.
4. AI concise rewrite (current draft is transcript text with whitespace normalization, explicitly labelled).
5. End-to-end two-layer critique and reviewed publish.
6. UI polish only after core works; then <=3 minute unlisted demo and build link. No publishing authorized/performed in this continuation; confidential brief not copied into project.

## Subsequent live results reported by the user

- Native comment returned Created real comment; user confirmed the pin and content in Figma.
- Local bridge connected; browser speech appeared in both helper and plugin.
- Spoken draft was reviewed and posted; user confirmed the resulting native comment text.
- A second selection produced Draft target: Ellipse 1 (3:2), frame 1:2, timestamp 2026-12-09T04:37:30.148Z (23:37:30 Dec 8 New York). This confirms another target was selected; posting/visual placement of that second draft is not yet independently verified.
- User approved conservative cleanup: preserve wording strength/reasons/numbers, immutable layer target, original beside draft, restore original, manual review before posting. User has no OpenAI API key and needs step-by-step onboarding.
- Review-03 implements the original/draft comparison, exact restoration, and review gate. AI cleanup and semantic ambiguity detection are still NOT implemented or claimed.
- At least 39.5 minutes wall-clock elapsed from continuation start to the user's supplied draft timestamp, including guided testing/waiting. Prior work and active-only time remain unknown; remaining 3-hour/5-hour budget cannot be stated exactly.

## AI key entry and integration

- User created an OpenAI key with All permissions; no real key was shared with the agent.
- Added helper password field and authenticated same-origin in-memory key setup/clear. Saving does not contact OpenAI or claim validation.
- Added conservative Responses API integration, fixed target, original retention, preview/apply, review reset, numeric guard, model-reported ambiguity handling and stale-response protection.
- Build/lint/23 tests passed; provider tests use fixtures only. Chrome key-input-02 empty-field UI verified. Credentialed model call pending user entry and explicit request.
- Restarted only the verified Here helper process. Pairing code changed; plugin must reconnect. Server launched in current chat terminal session.

## Demo UI pass — December 9, after 00:14 New York

- User confirmed the real AI-assisted reviewed comment workflow now works; this is user-reported live validation, not an independently replayed provider request.
- Reorganized the plugin into setup, capture, review/post and collapsed diagnostics; kept existing IDs and API behavior. Added concise posting result and current layer/bridge labels. No simulated recording/success state.
- Figma Desktop live screenshot/AX inspection confirmed demo-05 with real Ellipse 1 selection and readable lower controls after scrolling. No credentials were copied or persisted, no extra recordings, API calls or posts were made for visual QA.
- Build/lint/23 regression tests pass. Backed up original UI/controller at /private/tmp/here-before-demo05.
- Continuation wall-clock to 00:14 is approximately 76 minutes from 22:58, including waits/guided testing. Previous work duration remains unknown. At that point remaining time was <=104 minutes against the original 3-hour cap or <=224 minutes against the user's intended 5-hour budget, minus all pre-continuation work. Active-only time is not measured.

## Flow-06 UI revision — December 9
Gear-based session settings, single-task capture/review screens, speech/location SVG mark, DESIGN.md. Real browser audio-start status with authenticated sequence-validated heartbeats; stale active states stop displaying Listening after eight seconds. Existing original/target/review safeguards retained. Automated validation uses synthetic fixtures; actual microphone indicator still requires consenting live check. Time spent before this continuation remains unknown.

## Pomelo identity v1
Applied chosen I listening-seed direction: editable SVG, shared palette tokens, DESIGN.md and standalone brand-guide.html. Rebranded plugin and microphone helper with light pixel accents, lime actions/dark labels, readable regular-weight type. No server restart required. Compact mode is specified and illustrated, not yet implemented.

## Pixel icons v2
Replaced coarse 16px glyphs with detailed 32px stepped outlines, added waveform/stop/sparkle, updated inline usage and brand guide. Existing behavior unchanged.

## Compact-09
Implemented 80×190 compact mode, preserved full-view draft state, new-note badge, authenticated stop command polled by helper, 6s unconfirmed-stop fallback. Unit/HTTP tests passed; live Figma resize and consenting microphone Stop await runtime verification.

## Compact-10
Removed review checkbox; explicit Post is the confirmation. Added Figma start requests targeted at a registered helper tab, checked browser consent, bounded command freshness, and truthful listening acknowledgement. 27 tests passed. Real Chrome remote-start behavior still awaits user test.

## Depth-11
Connection-only onboarding, separate settings/workspace depths. Real helper URL 4318 and existing helper-to-plugin pairing retained. Open helper uses fixed authenticated host action. Actual validated bridge response unlocks workspace; disconnect restores onboarding.

## Notes-12
Applied supplied list layout with empty Start meeting state, expandable per-note review, saved frozen drafts and sequential Post all for saved notes only. Uncertain outcomes block retries and halt batch. User favicon embedded in helper/plugin HTML (Figma native development icon remains host-owned).

## Notes-13
Zero-note state now distinguishes start pending, confirmed listening, stop pending, idle and errors. Waveform/stop footer appears before the first transcript; Post all hidden until notes exist. No helper restart required.

## Notes-14 — inline review (option B)
Review no longer opens the separate review screen. The note row expands in place: target line ("on {layer} · locked"), AI wording (auto-requested from the existing helper /cleanup endpoint when the row opens), "What you said" folded, [Edit] [Post]. Edit turns the same text into a textarea with "Use what I said" and Cancel. While AI is working the row offers "Post what I said". AI failure / no helper / needsClarification falls back to the original transcript with a one-line note.
A row you opened and closed (Esc or opening another row) is saved as a reviewed draft; only reviewed drafts count toward Post all (n) — unreviewed notes are still never batch-posted. Post all asks for confirmation when posting 2+ notes. Posted notes leave the list with a "Posted on {layer}" toast; when none are left the panel shows All caught up. One filled button per view: Post all hides while a row is open. ⌘/Ctrl+Enter posts the open row.
Unchanged: postComment/publishNotes, uncertain-outcome blocking, frozen target snapshot, original transcript, pick-layer flow for unclear targets, compact mode, bridge. The previous review screen remains in the DOM (hidden) as a fallback.
Backups: backups/ui.notes-13.html, backups/prototype.test.notes-13.cjs.bak. Build/lint pass; 32 tests pass (2 new: inline AI → Post; AI failure fallback + reviewed-only Post all). Live AI call and live Figma posting from the inline row await user test in Figma.

## Notes-15 — select and delete
Select (beside the note count) enters selection mode: checkboxes, "n selected", Cancel/Esc. Footer shows Delete (n) and Post (m), where m counts only selected notes that were reviewed — unreviewed notes are still never batch-posted. Delete removes notes from this plugin list only (never touches Figma or the helper) with a 6-second Undo toast. Compact count now matches the visible list.
Fixed: the mic-state refresh (updateCompact → renderRecordingEmptyState) re-showed "Post all (0)" whenever any note existed; footer visibility is now computed in one place (syncFooter).
Backup: backups/ui.notes-14.html. Build/lint pass; 34 tests pass (2 new).

## Notes-16 — select all, pinned footer
Select mode adds Select all / Deselect all beside Cancel. The recording/Post footer is now position:sticky at the bottom and the "n notes / n selected" row is sticky at the top, so both stay visible while scrolling long lists. Toast sits just above the footer. Backup: backups/ui.notes-15.html. 35 tests pass, lint clean.

## Notes-17 — row Post, Post all, Show on canvas, layout fixes
Rows with a known target now show two actions: Review (opens the inline review) and Post (posts exactly the text shown, to the frozen target). Post all now covers every note with a known target, posted exactly as shown; 2+ notes are confirmed in a sheet that lists each layer and text before anything is sent. Notes without a target still need Pick layer and are never included. (This replaces notes-14/15's "reviewed only" batch rule at the user's request; the confirmation sheet is the review step.)
"Show on canvas" on each row and in the open row asks the controller to bring the note's frame into view (figma.getNodeByIdAsync → setCurrentPageAsync if needed → viewport.scrollAndZoomIntoView). Only the viewport moves; selection is not changed so selection history used for matching is not disturbed. Session-checked; missing nodes report back and show a toast.
Fixed: empty band under the footer (notes view now fills the window); dark buttons turning pale on hover (generic button hover rule overrode .onboard-primary).
Backups: backups/ui.notes-16.html, backups/code.notes-16.ts.bak. 37 tests pass (2 new + 2 updated for the new batch rule), lint clean. Live check needed in Figma: Show on canvas viewport move and real posting.

## Notes-18 — Show on canvas also selects the frame
At the user's request, Show on canvas now selects the note's frame (figma.currentPage.selection = [frame]) as well as scrolling/zooming to it. The change is published as a normal selection event and recorded in selection history: if used while speaking, the note being spoken attaches to that frame or becomes "Layer unclear" if the selection changed mid-sentence. Backup: backups/code.notes-17.ts.bak. 37 tests pass, lint clean.

## Notes-19 — fold notes that need a layer
Notes without a known target are grouped under one collapsed row at the end of the list ("8 notes need a layer · Show"). Show/Hide expands them in place; select mode always lists them so Select all and Delete still reach them. Notes with a target stay on top in spoken order. Backup: backups/ui.notes-18.html. 38 tests pass (1 new), lint clean.

## Notes-20 — "n ready" title with "need a layer" subtitle (option B)
The title counts only notes in the main list ("2 ready"). Notes without a target are summarised in one muted line under it ("+ 8 need a layer · Show"; "18 need a layer · Show" when none are ready) and appear at the end of the list when shown. The separate in-list group row is gone, so the title no longer competes with a second heading and the count is not repeated. Select mode lists every note and hides the subtitle. Backup: backups/ui.notes-19.html. 38 tests pass (group test rewritten), lint clean.

## Notes-21 — lighter Review button
Row Review is now a quiet button (no fill, light border; border darkens on hover) so Post reads as the stronger row action and Post all stays the only filled button. Backup: backups/ui.notes-20.html. 38 tests pass, lint clean.

## Notes-22 — comment pins step aside
Pins used to land on the layer's centre every time, so several comments on the same frame stacked. Before each post the UI now reads the file's existing comments (GET /v1/files/:key/comments, 5 s timeout, best effort) and avoids their FrameOffset positions plus this session's pins: centre, then +36 px, −36, +72, −72 on x, then the next row (+36 y). If the read fails (network, or a token without comment-read access), it falls back to avoiding only this session's pins. No POST is ever retried; the two "no retry" tests now count POST calls only. Backup: backups/ui.notes-21.html. 40 tests pass (2 new), lint clean. Live check needed in Figma: pin spacing on a real frame.

## Notes-23 — first run and all-caught-up
First run (no notes, not recording): Pomelo seed, "Ready when you are.", "Talk through your designs. Pomelo captures your feedback.", one dark Start recording button; no "0 ready" header and no footer. Starting/listening/stopping/error keep their status copy without the character ("Listening…" / "New notes will appear here.").
All notes posted and not recording: minimal check icon, "All caught up.", "You're good to go." — the posted count and Back to canvas are gone (Collapse lives in the header). If still recording, the Listening state is shown instead. Button and aria copy changed from "meeting" to "recording". Backup: backups/ui.notes-22.html. 42 tests pass (2 new), lint clean.

## Notes-24
- Compact listening waveform now shows Pomelo lime while live. `#compact-wave{color:muted}` (ID specificity) was overriding `.compact-wave.live`; added `#compact-wave.live`. Pulse dims to .6 instead of .45 so lime stays readable.
