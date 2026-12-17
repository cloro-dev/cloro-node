# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.8.0]

### Added

- `infiniteScroll` on `GoogleParams` for `client.monitor.google()`. It is for
  phones only (`device` `"mobile"`, `"ios"` or `"android"`). With it, `pages`
  is 1 to 10, and the result is one page: every result has `page` 1, and
  `position` counts on from 1.

### Changed

- The `pages` doc on `GoogleParams` says that `pages` is 1 to 3 without
  `infiniteScroll`. A request past result 30 returns a 400.

## [0.7.2]

### Changed

- Links to the website, docs and dashboard now use cloro.com. The API base URL stays api.cloro.dev.

## [0.7.1]

### Changed

- The README says that the free plan gives up to 3,000 free credits a
  month: 500 base credits, plus the rewards on the dashboard's "Earn free
  credits" page.

## [0.7.0]

### Added

- `client.monitor.metaAi()` for Meta AI (`POST /v1/monitor/meta-ai`), and the
  `MetaAiParams` type. The request takes `prompt` (up to 10,000 characters),
  `country`, an optional US `state`, and `include: { markdown, html }`. The
  result has `text`, `sources`, and `citationPills`.
- The `META_AI` task type for the async task queue.

## [0.6.2]

### Fixed

- `client.states()` sends the `country` query parameter, which the API
  requires. Before, every call returned 400. The parameter is `"US"` by default. The docstring now names the engines that accept `state`:
  ChatGPT, Gemini and Bing AI Mode.
- The client does not retry a `client.monitor.*` request after a read timeout,
  a dropped connection, a 502 or a 504. In these cases the server can complete
  the first request and charge for it, so a retry can charge again. The client
  still retries such a request when the connection did not open, and on a
  429, 500 or 503. An async task create follows the same rule, except when it
  has an `idempotencyKey` (for a batch, when each task has one). GET requests
  keep all retries.

### Changed

- The default request timeout is 320 seconds, up from 300. The server stops a
  sync request after 5 minutes, and the client now waits for that response.

## [0.6.1]

### Changed

- The package description and the README say that cloro is the API for AI
  answers. The code does not change.

## [0.6.0]

### Added

- `pages` (1 to 10) and `first` (the result to start at) in `BingParams`, for
  `client.monitor.bing()`.

## [0.5.0]

### Added

- `client.monitor.bing()` for Bing Search (`POST /v1/monitor/bing`), and the
  `BingParams` type. The request takes `query`, `country`, and
  `include: { html, aioverview }`. `aioverview` is `true` or
  `{ markdown: true }`. The result has `organicResults` and, when requested and
  Bing shows one, `aioverview`, in the same shapes as Google Search.
- The `BING` task type for the async task queue.

## [0.4.0]

### Added

- `client.monitor.bingAimode()` for Bing AI Mode
  (`POST /v1/monitor/bing/aimode`), and the `BingAiModeParams` type. The
  request takes `prompt`, `country`, an optional US `state`, and
  `include: { markdown, html }`. The result has `text`, `sources`, and
  `citationPills`.
- The `BING_AIMODE` task type for the async task queue.

## [0.3.0]

### Removed

- `client.monitor.copilot()`, `client.monitor.perplexity()`, and the `COPILOT`
  and `PERPLEXITY` task types. This is a breaking change. Copilot and
  Perplexity now block access for logged-out sessions. cloro uses logged-out
  sessions, so it cannot get their answers. The API now rejects
  `/v1/monitor/copilot` and `/v1/monitor/perplexity` with a `400`
  (`MODEL_UNAVAILABLE`). These requests cost no credits.

## [0.2.0]

### Removed

- `client.monitor.grok()` and the `GROK` task type. This is a breaking change.
  grok.com now shows a sign-up wall to all logged-out visitors before the first
  answer. cloro uses logged-out sessions, so it cannot get Grok answers. The
  API now rejects `/v1/monitor/grok` with a `400` (`MODEL_UNAVAILABLE`).

## [0.1.2]

### Changed

- The default request timeout is 300 seconds, up from 60. A sync request can
  run for several minutes, and the client retries on timeout.
- Corrected the `ConflictError` comment: a 409 is a reused idempotency key.

## [0.1.1]

### Changed

- README: link cloro.dev product pages (homepage, SERP API, Node/TypeScript
  guide, pricing) alongside the docs and dashboard links.

## [0.1.0]

### Added

- Initial `Cloro` client with bearer-token auth, configurable timeout, and
  automatic retries on timeouts, connection errors, and 429/5xx.
- `client.monitor.*` — synchronous endpoints for ChatGPT, Gemini, Perplexity,
  Copilot, Grok, AI Mode, Google Search, and Google News.
- `client.asyncTasks.*` — enqueue single/batch tasks, retrieve status, queue
  status, and a `wait()` poller with interval backoff plus a `run()` convenience
  (create + wait).
- `client.countries()` / `client.states()` reference-data helpers.
- Typed exception hierarchy rooted at `CloroError`.
- Ships ESM + CommonJS builds with bundled TypeScript declarations.
