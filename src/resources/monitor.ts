/** Synchronous monitor endpoints — one call per AI engine, Google Search or Bing Search. */
import type { Cloro } from "../client.js";

/** Extra output formats to request, e.g. `{ markdown: true, html: true }`. */
export type IncludeOptions = Record<string, unknown>;

/** Parameters for the prompt-based AI answer engines. */
export interface EngineParams {
  prompt: string;
  country: string;
  include?: IncludeOptions;
  [key: string]: unknown;
}

/**
 * Parameters for Bing AI Mode. `prompt` has a maximum of 3,500 characters
 * after URL encoding. Non-Latin scripts get fewer characters.
 */
export interface BingAiModeParams extends EngineParams {
  /** Two-letter US state code, for example `"CA"`. Use only with `country: "US"`. */
  state?: string;
  /** Set `markdown` or `html` to `true` to get these formats. */
  include?: { markdown?: boolean; html?: boolean };
}

/**
 * Parameters for Meta AI. `prompt` has a maximum of 10,000 characters. Meta AI
 * is not available in CN and RU.
 */
export interface MetaAiParams extends EngineParams {
  /** Two-letter US state code, for example `"CA"`. Use only with `country: "US"`. */
  state?: string;
  /** Set `markdown` or `html` to `true` to get these formats. */
  include?: { markdown?: boolean; html?: boolean };
}

/** Parameters for Google Search (SERP). */
export interface GoogleParams {
  query: string;
  country: string;
  location?: string;
  uule?: string;
  device?: string;
  /**
   * Number of results pages. Without `infiniteScroll`, 1 to 3 on every device:
   * Google asks for sign-in on page 4 and later, so a request past result 30
   * returns a 400. With `infiniteScroll` on a phone, 1 to 10. Each page after
   * the first costs 2 credits.
   */
  pages?: number;
  /**
   * Phones only (`device` `"mobile"`, `"ios"` or `"android"`; `"desktop"`
   * returns a 400). Loads pages 2 to `pages` below page 1 and returns them as
   * one page: every result has `page` 1, and `position` counts on from 1. Use
   * it to get results past page 3. It costs the same as the same number of
   * `pages`. Default `false`.
   */
  infiniteScroll?: boolean;
  include?: IncludeOptions;
  [key: string]: unknown;
}

/**
 * Parameters for Bing Search (SERP). `query` has a maximum of 3,500 characters
 * after URL encoding. Non-Latin scripts get fewer characters. The country
 * selects the Bing market. Bing Search has no `state` or `device`.
 */
export interface BingParams {
  query: string;
  country: string;
  /** Number of results pages, 1 to 10. Each page after the first costs 2 credits. */
  pages?: number;
  /** The result to start at, from 1. Bing shows no AI Overview when it is more than 1. */
  first?: number;
  /**
   * `html: true` adds the results page as `html`. `aioverview: true` adds the
   * Bing AI summary as `aioverview`. `aioverview: { markdown: true }` also adds
   * the summary as markdown.
   */
  include?: { html?: boolean; aioverview?: boolean | { markdown?: boolean } };
  [key: string]: unknown;
}

/** Parameters for Google News. */
export interface GoogleNewsParams {
  query: string;
  country: string;
  include?: IncludeOptions;
  [key: string]: unknown;
}

/** Drop keys whose value is `undefined` so they aren't serialized. */
function pruneUndefined(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/**
 * Real-time `POST /v1/monitor/*` endpoints.
 *
 * Each method resolves once the engine responds, with the parsed
 * `{ success, result }` envelope. For high-volume or long-running work, prefer
 * the async task queue ({@link Cloro.asyncTasks}).
 */
export class MonitorResource {
  constructor(private readonly client: Cloro) {}

  private run(path: string, body: Record<string, unknown>): Promise<any> {
    return this.client.request({ method: "POST", path, body: pruneUndefined(body) });
  }

  // -- AI answer engines (prompt-based) -------------------------------

  /** Monitor ChatGPT. `POST /v1/monitor/chatgpt`. */
  chatgpt(params: EngineParams): Promise<any> {
    return this.run("/v1/monitor/chatgpt", params);
  }

  /** Monitor Google Gemini. `POST /v1/monitor/gemini`. */
  gemini(params: EngineParams): Promise<any> {
    return this.run("/v1/monitor/gemini", params);
  }

  /** Monitor Google AI Mode. `POST /v1/monitor/aimode`. */
  aimode(params: EngineParams): Promise<any> {
    return this.run("/v1/monitor/aimode", params);
  }

  /** Monitor Bing AI Mode. `POST /v1/monitor/bing/aimode`. */
  bingAimode(params: BingAiModeParams): Promise<any> {
    return this.run("/v1/monitor/bing/aimode", params);
  }

  /** Monitor Meta AI. `POST /v1/monitor/meta-ai`. */
  metaAi(params: MetaAiParams): Promise<any> {
    return this.run("/v1/monitor/meta-ai", params);
  }

  // -- Google Search (query-based) ------------------------------------

  /** Monitor Google Search (SERP). `POST /v1/monitor/google`. */
  google(params: GoogleParams): Promise<any> {
    return this.run("/v1/monitor/google", params);
  }

  /** Monitor Google News. `POST /v1/monitor/google/news`. */
  googleNews(params: GoogleNewsParams): Promise<any> {
    return this.run("/v1/monitor/google/news", params);
  }

  // -- Bing Search (query-based) --------------------------------------

  /** Monitor Bing Search (SERP). `POST /v1/monitor/bing`. */
  bing(params: BingParams): Promise<any> {
    return this.run("/v1/monitor/bing", params);
  }
}
