# Here: technical feasibility prototype

## Current verification (2026-12-08, New York)

- User confirmed `Received #…` after the bridge-02 message receiver fix. Selection updates across different layers still need an explicit live check.
- TypeScript build, ESLint and 23 tests pass, including a real loopback HTTP bridge test. Test speech is synthetic fixture data only; no successful recording is inferred from it.
- Chrome helper opened successfully and displayed `Ready. Microphone is off.`
- Native comment creation/visual placement, actual consenting speech capture, and the Figma-to-localhost connection are **not yet verified**.
- Review-03 keeps each received transcript verbatim in a read-only original field beside the editable draft. Use original wording restores it exactly. Spoken drafts require a target/transcription/wording review checkbox, which resets after text edits or a new draft. **Optional AI editing is now implemented; a credentialed live call is still unverified.**

## Browser helper workflow

1. Run `npm run helper`. It binds only to `127.0.0.1:4318`. Open `http://localhost:4318` in Chrome.
2. Rerun Here after manifest changes. Confirm `review-04`, `Received #…`, and changing layer names when selecting different layers. Host source identity is not assumed; replies must echo the current UI session.
3. Copy the helper pairing code into **Helper pairing code** in Here, then **Connect helper**. This code is separate from the Figma PAT. Never enter the PAT in the helper.
4. In the browser helper, choose language, confirm consent, and press **Start microphone** yourself. Browser recognition can send audio to its provider. The helper never starts audio automatically, records audio files, or posts comments.
5. Select a layer inside a frame in Figma, then speak a short critique. Received segments show in Here. A target is suggested only when the selection history covers the start and stays unchanged through the estimated utterance interval. Otherwise explicitly choose the current selection. Speech event timing is approximate, not word-level alignment.
6. Choose **Draft for suggested target** or **Draft for current selection**. Review the frozen target and editable comment. It remains attached to that captured target if you select another layer. Clear the draft target to return to manual current-selection posting. Do not move/delete the target after drafting; regenerate the draft if you do.
7. Enter the correct file/branch key and PAT in Here only. Review and press **Post native comment**. Confirm the API response AND native pin location, first on a frame and then on nested/rotated layers. No automatic retry or automatic posting.
8. Stop capture in the helper. **Disconnect** in Here stops polling, not the browser microphone. Close the helper tab to end recognition; stop its terminal process to clear in-memory transcripts and pairing code.

The bridge validates session, ordering, timestamp range, text size and deduplication. Its random pairing code expires after five hours; at most 1,000 recent segments are retained in memory. Invalid origins/hosts are rejected; the opaque Figma iframe origin may use authenticated requests. Local-network/CSP restrictions can still block an actual Figma host; do not disable browser protections. Read the surfaced error and Figma console instead.

## Original probe setup (updated)

This is a development Figma Design plugin, not a production assistant. It creates no shapes and uses no AI service or simulated transcript/comment. `code.ts` reads selection through the official Plugin API; `ui.html` probes browser APIs, receives the local speech bridge, and calls the official REST comments endpoint.

## Run locally

1. Install Node.js and run `npm ci` in this directory (or `npm install` when updating dependencies).
2. Run `npm run build` and `npm run lint`. `npm run watch` rebuilds the controller while editing; UI HTML is loaded directly.
3. In Figma Desktop, open a Design file, use **Plugins → Development → Import plugin from manifest**, and select this directory's `manifest.json`.
4. Run **Here — feasibility prototype** from Development. Rerun after changing code/UI. Keep the window open while selecting canvas layers. The plugin never calls `closePlugin()`.
5. Selection JSON displays all selected nodes, name, ID, type, absolute axis-aligned bounding box (`null` if unavailable), page ID, and UTC snapshot timestamp. Empty/multiple selections are supported for inspection. Posting requires exactly one node.
6. Click **Test microphone + speech**, grant permission if prompted, and speak. Inspect capability flags, timestamped results/errors, and live transcript. **Stop** aborts recognition. The getUserMedia probe immediately stops every acquired track; if a permission request resolves after Stop, its tracks are still stopped. Recognition owns its own audio session. Copying a transcript into the comment is an explicit action.
7. Copy the file key from `https://www.figma.com/design/FILE_KEY/...` (use the branch key for a branch). Create a Figma personal access token with `file_comments:write` and access to this file. Enter it only in the password field. Select one layer, enter text, and click **Post native comment**. This is a real write under the token owner's identity.
8. Inspect HTTP status, raw API response, returned comment ID/client_meta, and the actual native pin in Figma's comments UI. Test a frame first, then text, rectangle, nested and rotated layers. Delete test comments manually when done.

The file key must match the open file. Node IDs are not globally unique; a wrong key could attach a comment to a different file. This minimal prototype does not verify file identity through additional REST reads. Manual comments capture the current target at click time; reviewed speech drafts use the explicitly reviewed snapshot. Both remain fixed during the request, even if selection changes afterward.

## Credentials

No hardcoded Figma token, persistent storage API, analytics, or credential logging is used. The local helper stores only session/transcript data in memory. The PAT stays in the password input and transient request memory; **Clear token** clears the input, closing the plugin destroys the iframe. An in-flight request retains its token until completion. `https://api.figma.com` is allowlisted; `http://localhost:4318` is additionally allowed during development for transcript polling. The helper never receives the Figma PAT. Tokens go in the `X-Figma-Token` header, never a URL. Do not paste tokens into source, screenshots, comments, or console logs. `.env` and common local credential files are ignored as an additional safeguard.

## Technical limits / what the probe proves

- Selection uses `figma.on('selectionchange')` and a UI-ready handshake, plus page changes. Figma events are asynchronous and may coalesce rapid changes. This is event-driven observation, not a recording of every intermediate selection. Renaming/moving a node without changing selection does not refresh the displayed snapshot; posting always captures fresh metadata.
- Microphone API presence is not permission. Figma controls iframe sandbox/Permissions Policy, and the host browser/OS controls microphone access. The plugin cannot grant itself permission. It reports the actual DOMException name/message and speech error code/message. If an API is absent, it reports absence rather than inventing an error. A permission prompt may remain pending until the user answers; Stop cannot cancel that browser prompt.
- Web Speech recognition has limited browser support, can exist but fail to start, and may use a browser-vendor remote service. Network access for that service is browser-managed; the prototype does not add a proxy or external transcription fallback. Test Desktop and web hosts separately where development plugin execution is available. Local checks cannot establish host microphone support.
- REST `POST /v1/files/:file_key/comments` uses `{message, client_meta: {node_id, node_offset}}`. The anchor now identifies the nearest containing FRAME and transforms the selected layer center into that frame's coordinates, including rotation. A layer without a containing frame or invertible transform is blocked. The UI discloses the frame anchor; this is not a claim of direct attachment to an arbitrary layer. Automated transform tests pass, but native visual placement must still be verified. HTTP success confirms creation, not placement.
- A missing/expired token, wrong scope, missing file access, API rate limits, CORS/CSP, or network failure can block posting. HTTP status/body and Retry-After (when exposed) are shown. Browsers may only expose `TypeError: Failed to fetch`; console details may be needed to distinguish CSP/CORS/network failures. A 20-second timeout or transport failure has an unknown write outcome. Check Figma before retrying. There are no automatic retries.
- No native Plugin API comment-creation call is assumed. Comments are real REST writes and may need a moment to appear in the editor. No credentialed live comment or actual Figma iframe microphone result is claimed by automated checks.

## Checks

`npm run build`, `npm run lint`, and `npm test` check the TypeScript controller, inline UI syntax, selection messaging, microphone failure/cleanup paths, and REST request/response behavior using isolated test doubles. Test doubles only exist in tests; the plugin itself invokes real APIs. Run the manual steps above for host feasibility and actual comment placement.

## References

- [Figma selection events](https://developers.figma.com/docs/plugins/api/properties/figma-on/)
- [Figma UI and iframe messaging](https://developers.figma.com/docs/plugins/creating-ui/)
- [Figma REST comments endpoint](https://developers.figma.com/docs/rest-api/comments-endpoints/)
- [Figma comment anchor types](https://developers.figma.com/docs/rest-api/comments-property-types/)
- [Figma token scopes](https://developers.figma.com/docs/rest-api/scopes/)
- [Figma network allowlist](https://developers.figma.com/docs/plugins/manifest/)
- [getUserMedia permissions](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
- [SpeechRecognition support and remote processing](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)

## OpenAI key setup (key-input-01)

The localhost helper now has a separate password input labelled OpenAI API key. Use key for this session stores the key in the running helper process only, then clears the input. Clear OpenAI key removes it. The key is never returned by status/pair/events routes, logged, persisted, or sent to Figma. The same-origin authenticated setup route rejects the opaque plugin origin. Server shutdown/restart and the five-hour session expiry clear it. Closing the browser tab alone does not clear server memory; use Clear OpenAI key.

**Saving the key does not validate it with OpenAI or make a paid request.** The status explicitly distinguishes local key configuration from successful provider authentication. No real API key was used in automated tests.

## Optional conservative AI editing (review-04 / key-input-02)

1. In Chrome, reload the helper and enter your OpenAI key in its password field. Use key for this session stores it in memory only; its configured status is not proof of provider authentication.
2. Rerun Here to load review-04. Re-pair using the current helper code after a server restart. Record consenting test speech and choose a draft target.
3. Send to OpenAI · Suggest minimal edit sends only the original transcript text to the Responses API using gpt-6.1-terra, store:false, no tools, bounded output and a 45-second timeout. Usage may be charged. Figma credentials, layer identifiers, and audio files are not included.
4. The original and comment stay unchanged until Apply suggestion to draft. Stale responses are discarded after manual edits/new drafts/disconnect. Numbers/units changed by the model are rejected; semantic fidelity still requires human review. Ambiguity detected by the model preserves original text and disables Apply. You can manually clarify the original and confirm review.
5. Applying a suggestion resets the review checkbox. Post remains an explicit user action. No API or publication retries happen automatically.

Build, lint and 23 tests pass, including mocked provider failure/ambiguity/numeric/stale-response tests. Actual OpenAI credentials, account access, billing and real model quality remain unverified. Browser verified key-input-02 with the key field empty and microphone off.

References: https://developers.openai.com/api/docs/models/gpt-6.1-terra and https://developers.openai.com/api/docs/guides/structured-outputs

## Demo UI (demo-05)

The plugin now groups the workflow into Capture feedback and Review & post. Connection & account setup holds pairing/file/PAT fields. Technical messages and raw comment responses are under Connection & technical details; concise posting results and AI errors remain in the main flow. The optional AI panel must be opened to request/apply a suggestion. Existing transcript, target locking, review, credential, and publishing behavior is retained. No recording indicator is inferred from helper connectivity.

Figma Desktop visual check: demo-05 displayed the real selected Ellipse 1, both main cards, collapsed setup/diagnostics, original/draft fields, AI disclosure, review checkbox, and Post to Figma button. Scrolling to the bottom was verified. Build/lint and all 23 existing tests passed. This layout check did not make another API call or publish a comment.

### Flow-06 interface
Open the header gear for session setup. Select a layer and speak in the helper. Review comment opens the draft; uncertain matches require Attach to selected layer. Compare original and editable comment, optionally request/apply AI wording, confirm review, then Post comment. All feedback returns to captured notes; Continue your draft preserves unfinished edits. Listening is driven by browser audio-start plus fresh helper heartbeats, not connection alone. Restart helper after updating and refresh/re-pair; keys remain memory-only.
