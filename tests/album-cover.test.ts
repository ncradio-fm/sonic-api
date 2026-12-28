import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "test-key";
const MAPPING = JSON.stringify({
  artists: [
    { name: "adele", coverFile: "adele.webp" },
    { name: "lost", coverFile: "lost.webp" },
  ],
});

function fakeBucket(files: Record<string, string>) {
  return {
    get: vi.fn(async (key: string, options?: { onlyIf?: Headers }) => {
      if (!(key in files)) return null;
      const httpEtag = `"${key}"`;
      if (options?.onlyIf?.get("if-none-match") === httpEtag) return { httpEtag };
      return { httpEtag, body: files[key], json: async () => JSON.parse(files[key]) };
    }),
  };
}

const files = () => ({
  "artistMapping.json": MAPPING,
  "adele.webp": "adele",
});

describe("GET /api/album-cover", () => {
  let handler: (context: never) => Response | Promise<Response>;
  let bucket: ReturnType<typeof fakeBucket>;

  const call = (
    query: string,
    headers: Record<string, string> = { "x-api-key": KEY },
    apiKey: string | undefined = KEY,
  ) =>
    handler({
      request: new Request(`https://x.test/api/album-cover${query}`, { headers }),
      env: { COVERS: bucket, API_KEY: apiKey },
    } as never);

  beforeEach(async () => {
    vi.resetModules(); // the mapping is cached per module instance
    vi.useRealTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    bucket = fakeBucket(files());
    // Built at run time: functions/ has its own Workers types and tsconfig.
    const path = "../functions/api/album-cover";
    handler = (await import(/* @vite-ignore */ path)).onRequestGet;
  });

  it("rejects a missing, wrong or empty key", async () => {
    expect((await call("?artist=adele", {})).status).toBe(401);
    expect((await call("?artist=adele", { "x-api-key": "no" })).status).toBe(401);
    expect((await call("?artist=adele", { "x-api-key": "" }, "")).status).toBe(401);
    expect(bucket.get).not.toHaveBeenCalled();
  });

  it("ignores a line break around the stored key", async () => {
    const headers = { "x-api-key": KEY };
    expect((await call("?artist=adele", headers, `${KEY}\n`)).status).toBe(200);
    expect((await call("?artist=adele", { "x-api-key": "" }, "\n")).status).toBe(401);
  });

  it("requires an artist", async () => {
    expect((await call("")).status).toBe(400);
    expect((await call("?artist=%20")).status).toBe(400);
  });

  it("returns the cover", async () => {
    const res = await call("?artist=Adele");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(res.headers.get("cache-control")).toContain("private");
    expect(await res.text()).toBe("adele");
  });

  it.each(["nobody", "lost"])("returns 404 when there is no cover for %s", async (a) => {
    const res = await call(`?artist=${a}`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Cover not found" });
  });

  it("answers 304 when the caller has the current version", async () => {
    const res = await call("?artist=adele", {
      "x-api-key": KEY,
      "if-none-match": '"adele.webp"',
    });
    expect(res.status).toBe(304);
    expect(await res.text()).toBe("");
  });

  it("returns 500 when the mapping cannot be read", async () => {
    bucket = fakeBucket({});
    expect((await call("?artist=adele")).status).toBe(500);
  });

  it("keeps using the last good mapping when a refresh fails", async () => {
    vi.useFakeTimers();
    await call("?artist=adele");
    bucket = fakeBucket({ ...files(), "artistMapping.json": "{ broken" });
    vi.advanceTimersByTime(10 * 60 * 1000);
    expect((await call("?artist=adele")).status).toBe(200);
  });
});
