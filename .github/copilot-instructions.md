# GitHub Copilot repository instructions (strict)

## Scope and safety

- Only change code and files inside this repository.
- Keep changes minimal and directly related to the request/issue.
- In the devcontainer `pm2-runtime` is PID 1: never `pm2 stop`, `pm2 delete` or `pm2 kill` (that ends the whole container); use `pm2 restart magicmirror`. The mirror does not restart on file changes (`watch: false`).
- Do not introduce new dependencies unless explicitly required; if you do, update `package.json` (and existing lockfiles).
- Never commit secrets (tokens, API keys, session cookies, personal data).

## MagicMirror module conventions

- Preserve the standard MagicMirror module structure and naming (e.g., `MMM-*.js`, `node_helper.js`, `translations/`, `*.css`).
- Keep the public module API stable (`Module.register`, notification handling, config schema) unless the request requires a breaking change.
- Prefer predictable caching and clear logging for external API calls.

## This module's architecture

- Shared infrastructure comes from the `lib/mmm-shared` submodule: transport
  (`createTransport`/`createNodeTransport`), `createLogger`, `createErrorFactory` and
  `createLifecycle`. Do not reimplement polling, request correlation or logging locally.
- The backend owns the schedule (MODULE-PLAN C1-C3): the frontend sends `CONFIGURE` once and
  `SESSION_STATE` (active/paused); `lib/mmm-shared/backend-session.js` runs a `createLifecycle` per
  instance in `node_helper` and pushes `DATA`/`FETCH_FAILED` events. The frontend lifecycle
  has no `onFetch` - it only gates rendering (`lifecycle.render()`). `backend-session.js` comes
  from the `lib/mmm-shared` submodule (tests there); change it in the mmm-shared repo.
- Task filtering by date/completion happens in the backend (`lib/task-filter.js`), not in
  `TaskRenderer`.
- Only the fields in `DISPLAY_FIELDS` (`lib/task-pipeline.js`) reach the browser; description,
  attendees, location and the rest of the parsed VTODO stay on the server. A field the renderer
  starts to read must be added there (the render comparison in `tests/task-pipeline.test.js`
  catches a missing one).
- File layout: `node_helper.js` only wires the hub. Reading: `lib/webDavHelper.js` (DAV only) →
  `lib/task-pipeline.js` (parse ICS, fill empty priority/sort index, sort, nest, filter;
  `prepareTasks()` is everything but the filter, also used by `scripts/cli-debug.js`). Request
  timeouts for both paths: `lib/with-timeout.js`. Calendar headings (`config.headings`) are picked
  by the calendar's place in the list, in the renderer. Writing: `TOGGLE_TASK` is routed by the
  hub (`hub.route`) to `lib/task-toggle.js` → `lib/vtodo-completer.js`. Toggles of one task run
  one after another; after the timeout no further write starts (AbortSignal checked before each
  PUT), and a write that finishes late triggers a refresh. Frontend: the module
  only holds state; `lib/task-renderer.js` builds the DOM (`renderModule`) and
  `lib/long-press.js` handles the gesture. Both are loaded via `getScripts()` and tested with
  the fake DOM in `tests/helpers/fake-dom.js`.
- `lib/` modules log through `lib/logger.js` (fed by `node_helper`), not `console`, so
  levels and password redaction apply.
- The long-press toggle is the only path that writes to the server, and it works in both
  directions (`completeVTodo` / `uncompleteVTodo` in `lib/vtodo-completer.js`). Recurring
  tasks are split into a completed occurrence plus a series moved to its next due date;
  additional dates (`RDATE`) before that date become a task of their own.
- ICS content is CRLF. `parseICS` strips the CR; keep it that way - matching against a
  component name with a trailing CR silently breaks every lookup. It also unfolds folded
  lines (`line`) while keeping the raw lines (`original`) for byte-identical write-back.

## Quality bar

- Follow the repository's existing Biome configuration.
- Avoid broad refactors “for cleanliness”; do focused edits.
- Changes to `lib/vtodo-completer.js` need a test in `tests/`; it is the only code that
  writes back to the user's calendar. Run `node --run test` and `node --run lint`.

## References

- GitHub Copilot repository instructions: https://docs.github.com/de/copilot/how-tos/configure-custom-instructions/add-repository-instructions
- MagicMirror² documentation: https://docs.magicmirror.builders/
- MagicMirror² module development: https://docs.magicmirror.builders/development/module-development.html
- MagicMirror² configuration reference: https://docs.magicmirror.builders/configuration/introduction.html
- Node.js documentation: https://nodejs.org/en/docs
- npm CLI documentation: https://docs.npmjs.com/cli/
- tsdav (CalDAV client) docs: https://tsdav.vercel.app/
- RFC 5545 (iCalendar, VTODO): https://www.rfc-editor.org/rfc/rfc5545
