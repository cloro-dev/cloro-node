// Unit tests — no network; all HTTP is served by an injected fetch mock.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  APIConnectionError,
  APITimeoutError,
  AuthenticationError,
  BadRequestError,
  Cloro,
  CloroError,
  InternalServerError,
  RateLimitError,
  TaskFailedError,
  TaskTimeoutError,
} from "../src/index.js";
import type { CloroOptions, FetchLike } from "../src/index.js";

// The SDK targets the DOM lib for web types (fetch/Response) and avoids a hard
// dependency on @types/node; these tests run under vitest (Node), so declare
// the one Node global they touch rather than pulling in conflicting node types.
declare const process: { env: Record<string, string | undefined> };

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;

function makeClient(handler: Handler, options: Partial<CloroOptions> = {}): Cloro {
  const fetchMock: FetchLike = async (url, init) => handler(url, init ?? {});
  return new Cloro({ apiKey: "sk_test", fetch: fetchMock, ...options });
}

function json(status: number, body: unknown, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

describe("Cloro client", () => {
  const prevKey = process.env.CLORO_API_KEY;
  beforeEach(() => {
    delete process.env.CLORO_API_KEY;
  });
  afterEach(() => {
    if (prevKey === undefined) delete process.env.CLORO_API_KEY;
    else process.env.CLORO_API_KEY = prevKey;
  });

  it("requires an API key", () => {
    expect(() => new Cloro()).toThrow(CloroError);
  });

  it("reads the API key from the environment", () => {
    process.env.CLORO_API_KEY = "sk_env";
    expect(new Cloro({ fetch: (async () => json(200, {})) as FetchLike }).apiKey).toBe("sk_env");
  });

  it("does not expose the discontinued Copilot and Perplexity engines", () => {
    const client = makeClient(() => json(200, {}));
    expect("copilot" in client.monitor).toBe(false);
    expect("perplexity" in client.monitor).toBe(false);
  });

  it("sends the request and parses the response for monitor.chatgpt", async () => {
    const seen: Record<string, unknown> = {};
    const client = makeClient((url, init) => {
      seen.url = url;
      seen.auth = (init.headers as Record<string, string>).Authorization;
      seen.body = init.body;
      return json(200, { success: true, result: { text: "hi" } });
    });

    const res = await client.monitor.chatgpt({
      prompt: "hello",
      country: "US",
      include: { markdown: true },
    });

    expect(res.result.text).toBe("hi");
    expect(seen.url).toBe("https://api.cloro.dev/v1/monitor/chatgpt");
    expect(seen.auth).toBe("Bearer sk_test");
    expect(seen.body).toContain('"prompt":"hello"');
    expect(seen.body).toContain('"markdown":true');
  });

  it("uses the google endpoint with a query", async () => {
    let seenUrl = "";
    const client = makeClient((url) => {
      seenUrl = url;
      return json(200, { success: true, result: {} });
    });
    await client.monitor.google({ query: "best crm", country: "US", pages: 2 });
    expect(seenUrl.endsWith("/v1/monitor/google")).toBe(true);
  });

  it("sends infiniteScroll in the google body", async () => {
    let body: unknown;
    const client = makeClient((_url, init) => {
      body = JSON.parse(init.body as string);
      return json(200, { success: true, result: {} });
    });
    await client.monitor.google({
      query: "best crm",
      country: "US",
      device: "mobile",
      pages: 10,
      infiniteScroll: true,
    });
    expect(body).toEqual({
      query: "best crm",
      country: "US",
      device: "mobile",
      pages: 10,
      infiniteScroll: true,
    });
  });

  it("sends monitor.bingAimode to the Bing AI Mode endpoint", async () => {
    const seen: Record<string, unknown> = {};
    const client = makeClient((url, init) => {
      seen.url = url;
      seen.body = JSON.parse(init.body as string);
      return json(200, { success: true, result: { text: "hi", sources: [], citationPills: [] } });
    });

    const res = await client.monitor.bingAimode({
      prompt: "hello",
      country: "US",
      state: "CA",
      include: { markdown: true, html: true },
    });

    expect(res.result.citationPills).toEqual([]);
    expect(seen.url).toBe("https://api.cloro.dev/v1/monitor/bing/aimode");
    expect(seen.body).toEqual({
      prompt: "hello",
      country: "US",
      state: "CA",
      include: { markdown: true, html: true },
    });
  });

  it("sends monitor.metaAi to the Meta AI endpoint", async () => {
    const seen: Record<string, unknown> = {};
    const client = makeClient((url, init) => {
      seen.url = url;
      seen.body = JSON.parse(init.body as string);
      return json(200, { success: true, result: { text: "hi", sources: [], citationPills: [] } });
    });

    const res = await client.monitor.metaAi({
      prompt: "hello",
      country: "US",
      state: "CA",
      include: { markdown: true, html: true },
    });

    expect(res.result.citationPills).toEqual([]);
    expect(seen.url).toBe("https://api.cloro.dev/v1/monitor/meta-ai");
    expect(seen.body).toEqual({
      prompt: "hello",
      country: "US",
      state: "CA",
      include: { markdown: true, html: true },
    });
  });

  it("sends monitor.bing to the Bing Search endpoint", async () => {
    const seen: Record<string, unknown> = {};
    const client = makeClient((url, init) => {
      seen.url = url;
      seen.body = JSON.parse(init.body as string);
      return json(200, {
        success: true,
        result: { organicResults: [], aioverview: { text: "hi", sources: [] } },
      });
    });

    const res = await client.monitor.bing({
      query: "best crm",
      country: "US",
      pages: 3,
      first: 41,
      include: { html: true, aioverview: { markdown: true } },
    });

    expect(res.result.organicResults).toEqual([]);
    expect(res.result.aioverview.text).toBe("hi");
    expect(seen.url).toBe("https://api.cloro.dev/v1/monitor/bing");
    expect(seen.body).toEqual({
      query: "best crm",
      country: "US",
      pages: 3,
      first: 41,
      include: { html: true, aioverview: { markdown: true } },
    });
  });

  it("drops undefined values from the body", async () => {
    let body = "";
    const client = makeClient((_url, init) => {
      body = String(init.body);
      return json(200, { success: true, result: {} });
    });
    await client.monitor.chatgpt({ prompt: "x", country: "US" }); // include omitted
    expect(body).not.toContain("include");
  });

  it("maps status codes to typed errors", async () => {
    const client = makeClient(() => json(401, { error: { message: "bad key" } }));
    const err = await client.monitor.chatgpt({ prompt: "x", country: "US" }).catch((e) => e);
    expect(err).toBeInstanceOf(AuthenticationError);
    expect(err.statusCode).toBe(401);
    expect(String(err)).toContain("bad key");
  });

  it("maps 422 to BadRequestError", async () => {
    const client = makeClient(() => json(422, { error: { message: "invalid task" } }));
    const err = await client.asyncTasks
      .createBatch([{ taskType: "CHATGPT", payload: { prompt: "x", country: "US" } }])
      .catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestError);
    expect(err.statusCode).toBe(422);
  });

  it("retries a 429 then succeeds", async () => {
    let calls = 0;
    const client = makeClient(
      () => {
        calls += 1;
        if (calls === 1) return json(429, { error: "slow down" }, { "retry-after": "0" });
        return json(200, { success: true, result: { text: "ok" } });
      },
      { maxRetries: 2 },
    );
    const res = await client.monitor.chatgpt({ prompt: "x", country: "US" });
    expect(res.result.text).toBe("ok");
    expect(calls).toBe(2);
  });

  it("exhausts retries and raises RateLimitError", async () => {
    const client = makeClient(() => json(429, { error: "slow down" }, { "retry-after": "0" }), {
      maxRetries: 1,
    });
    await expect(client.monitor.chatgpt({ prompt: "x", country: "US" })).rejects.toBeInstanceOf(
      RateLimitError,
    );
  });
});

describe("async task queue", () => {
  it("create returns a task handle", async () => {
    const client = makeClient(() =>
      json(200, {
        success: true,
        task: {
          id: "t-1",
          taskType: "CHATGPT",
          status: "QUEUED",
          priority: 1,
          createdAt: "2026-04-09T15:00:00.000Z",
        },
        credits: { creditsToCharge: 5, creditsCharged: null },
      }),
    );
    const task = await client.asyncTasks.create({
      taskType: "CHATGPT",
      payload: { prompt: "x", country: "US" },
    });
    expect(task.id).toBe("t-1");
    expect(task.status).toBe("QUEUED");
  });

  it("create sends the BING_AIMODE task type", async () => {
    let body: Record<string, unknown> = {};
    const client = makeClient((_url, init) => {
      body = JSON.parse(init.body as string);
      return json(200, { success: true, task: { id: "t-2", taskType: "BING_AIMODE", status: "QUEUED" } });
    });
    const task = await client.asyncTasks.create({
      taskType: "BING_AIMODE",
      payload: { prompt: "x", country: "US" },
    });
    expect(body.taskType).toBe("BING_AIMODE");
    expect(task.taskType).toBe("BING_AIMODE");
  });

  it("create sends the META_AI task type", async () => {
    let body: Record<string, unknown> = {};
    const client = makeClient((_url, init) => {
      body = JSON.parse(init.body as string);
      return json(200, { success: true, task: { id: "t-4", taskType: "META_AI", status: "QUEUED" } });
    });
    const task = await client.asyncTasks.create({
      taskType: "META_AI",
      payload: { prompt: "x", country: "US" },
    });
    expect(body.taskType).toBe("META_AI");
    expect(task.taskType).toBe("META_AI");
  });

  it("create sends the BING task type", async () => {
    let body: Record<string, unknown> = {};
    const client = makeClient((_url, init) => {
      body = JSON.parse(init.body as string);
      return json(200, { success: true, task: { id: "t-3", taskType: "BING", status: "QUEUED" } });
    });
    const task = await client.asyncTasks.create({
      taskType: "BING",
      payload: { query: "x", country: "US" },
    });
    expect(body.taskType).toBe("BING");
    expect(task.taskType).toBe("BING");
  });

  it("wait polls until COMPLETED", async () => {
    const states = ["QUEUED", "PROCESSING", "COMPLETED"];
    let n = 0;
    const client = makeClient(() => {
      const state = states[n++];
      const body: Record<string, unknown> = { task: { id: "t-1", status: state } };
      if (state === "COMPLETED") body.response = { success: true, result: { text: "done" } };
      return json(200, body);
    });
    const result = await client.asyncTasks.wait("t-1", { pollInterval: 0, backoff: 1 });
    expect(result.task.status).toBe("COMPLETED");
    expect(result.response.result.text).toBe("done");
  });

  it("wait rejects on FAILED", async () => {
    const client = makeClient(() => json(200, { task: { id: "t-1", status: "FAILED" } }));
    await expect(client.asyncTasks.wait("t-1", { pollInterval: 0 })).rejects.toBeInstanceOf(
      TaskFailedError,
    );
  });

  it("wait times out", async () => {
    const client = makeClient(() => json(200, { task: { id: "t-1", status: "QUEUED" } }));
    await expect(
      client.asyncTasks.wait("t-1", { pollInterval: 0, timeout: 0 }),
    ).rejects.toBeInstanceOf(TaskTimeoutError);
  });

  it("createBatch returns the results array", async () => {
    const client = makeClient(() =>
      json(200, {
        success: true,
        summary: { total: 2, succeeded: 1, failed: 1 },
        results: [
          { success: true, index: 0, task: { id: "t-1", status: "QUEUED" } },
          { success: false, index: 1, error: { code: "VALIDATION_ERROR", message: "bad" } },
        ],
      }),
    );
    const results = await client.asyncTasks.createBatch([
      { taskType: "CHATGPT", payload: { prompt: "a", country: "US" } },
      { taskType: "CHATGPT", payload: {} },
    ]);
    expect(results).toHaveLength(2);
    expect(results[0].task.id).toBe("t-1");
    expect(results[1].error.code).toBe("VALIDATION_ERROR");
  });
});

describe("states", () => {
  it("sends the country, US by default", async () => {
    const urls: string[] = [];
    const client = makeClient((url) => {
      urls.push(url);
      return json(200, [{ code: "CA", name: "California" }]);
    });
    expect(await client.states()).toEqual([{ code: "CA", name: "California" }]);
    await client.states("GB");
    expect(urls).toEqual([
      "https://api.cloro.dev/v1/states?country=US",
      "https://api.cloro.dev/v1/states?country=GB",
    ]);
  });
});

// The retry tests use maxRetries: 1, so a retry waits one 500 ms backoff.
describe("retries", () => {
  type Outcome = number | "timeout" | "refused" | "reset";

  function fail(outcome: Exclude<Outcome, number>): Error {
    if (outcome === "timeout") {
      const err = new Error("This operation was aborted");
      err.name = "AbortError";
      return err;
    }
    const code = outcome === "refused" ? "ECONNREFUSED" : "ECONNRESET";
    return Object.assign(new TypeError("fetch failed"), { cause: { code } });
  }

  /** A client whose fetch gives each outcome in turn; the last one repeats. */
  function clientWith(...outcomes: Outcome[]): { client: Cloro; calls: () => number } {
    let n = 0;
    const client = makeClient(
      () => {
        const outcome = outcomes[Math.min(n, outcomes.length - 1)];
        n += 1;
        if (typeof outcome === "number") return json(outcome, { success: outcome === 200 });
        throw fail(outcome);
      },
      { maxRetries: 1 },
    );
    return { client, calls: () => n };
  }

  const chatgpt = (client: Cloro) => client.monitor.chatgpt({ prompt: "x", country: "US" });

  it("does not retry a monitor request that timed out", async () => {
    const { client, calls } = clientWith("timeout", 200);
    await expect(chatgpt(client)).rejects.toBeInstanceOf(APITimeoutError);
    expect(calls()).toBe(1);
  });

  it("does not retry a monitor request after the connection opened", async () => {
    const { client, calls } = clientWith("reset", 200);
    await expect(chatgpt(client)).rejects.toBeInstanceOf(APIConnectionError);
    expect(calls()).toBe(1);
  });

  it("retries a monitor request when the connection did not open", async () => {
    const { client, calls } = clientWith("refused", 200);
    expect((await chatgpt(client)).success).toBe(true);
    expect(calls()).toBe(2);
  });

  it.each([502, 504])("does not retry a monitor request on a gateway %i", async (status) => {
    const { client, calls } = clientWith(status, 200);
    await expect(chatgpt(client)).rejects.toBeInstanceOf(InternalServerError);
    expect(calls()).toBe(1);
  });

  it.each([500, 503])("retries a monitor request on %i", async (status) => {
    const { client, calls } = clientWith(status, 200);
    expect((await chatgpt(client)).success).toBe(true);
    expect(calls()).toBe(2);
  });

  it.each(["timeout", 502] as const)("retries a GET on %s", async (outcome) => {
    const { client, calls } = clientWith(outcome, 200);
    await client.countries();
    expect(calls()).toBe(2);
  });

  it("retries a timed-out async create only with an idempotency key", async () => {
    const task = { taskType: "CHATGPT" as const, payload: { prompt: "x", country: "US" } };

    let c = clientWith("timeout");
    await expect(c.client.asyncTasks.create(task)).rejects.toBeInstanceOf(APITimeoutError);
    expect(c.calls()).toBe(1);

    c = clientWith("timeout");
    await expect(
      c.client.asyncTasks.create({ ...task, idempotencyKey: "k-1" }),
    ).rejects.toBeInstanceOf(APITimeoutError);
    expect(c.calls()).toBe(2);
  });

  it("retries a timed-out batch only when every task has a key", async () => {
    const task = { taskType: "CHATGPT" as const, payload: { prompt: "x", country: "US" } };

    let c = clientWith("timeout");
    await expect(
      c.client.asyncTasks.createBatch([{ ...task, idempotencyKey: "k-1" }, task]),
    ).rejects.toBeInstanceOf(APITimeoutError);
    expect(c.calls()).toBe(1);

    c = clientWith("timeout");
    await expect(
      c.client.asyncTasks.createBatch([
        { ...task, idempotencyKey: "k-1" },
        { ...task, idempotencyKey: "k-2" },
      ]),
    ).rejects.toBeInstanceOf(APITimeoutError);
    expect(c.calls()).toBe(2);
  });
});
