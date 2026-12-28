import {
  buildCoverIndex,
  normalizeArtistName,
  type ArtistMapping,
} from "../../lib/artists";

interface Env {
  COVERS: R2Bucket;
  API_KEY?: string;
}

const MAPPING_FILE = "artistMapping.json";
const MAPPING_TTL_MS = 5 * 60 * 1000;

// Kept between requests for as long as Cloudflare keeps this instance alive.
let cached: { index: Map<string, string>; expires: number } | undefined;

async function getCoverIndex(bucket: R2Bucket): Promise<Map<string, string>> {
  if (cached && cached.expires > Date.now()) return cached.index;

  try {
    const object = await bucket.get(MAPPING_FILE);
    if (!object) throw new Error(`${MAPPING_FILE} is missing from the bucket`);
    const index = buildCoverIndex(await object.json<ArtistMapping>());
    cached = { index, expires: Date.now() + MAPPING_TTL_MS };
    return index;
  } catch (error) {
    // A broken upload shouldn't take the API down while we have a good copy.
    if (!cached) throw error;
    console.error("Could not refresh the artist mapping, using old copy", error);
    return cached.index;
  }
}

// Compares hashes so that timing reveals nothing about the key.
async function isAuthorized(request: Request, apiKey?: string) {
  const provided = request.headers.get("x-api-key");
  if (!apiKey || !provided) return false;

  const encoder = new TextEncoder();
  const [a, b] = await Promise.all(
    [apiKey, provided].map((value) =>
      crypto.subtle.digest("SHA-256", encoder.encode(value)),
    ),
  );
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}

function jsonError(
  error: string,
  status: number,
  cacheControl = "no-store",
): Response {
  return Response.json(
    { error },
    { status, headers: { "Cache-Control": cacheControl } },
  );
}

// GET /api/album-cover?artist=artist-name
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  // A key pasted into the dashboard can end in an invisible line break.
  const apiKey = env.API_KEY?.trim();
  if (!apiKey) console.error("API_KEY is not set, rejecting all requests");
  if (!(await isAuthorized(request, apiKey))) {
    return jsonError("Unauthorized", 401);
  }

  const artist = new URL(request.url).searchParams.get("artist")?.trim();
  if (!artist) return jsonError("Artist name is required", 400);

  try {
    const index = await getCoverIndex(env.COVERS);
    const coverFile = index.get(normalizeArtistName(artist));

    const conditions = new Headers();
    const etag = request.headers.get("if-none-match");
    if (etag) conditions.set("if-none-match", etag);

    const object = coverFile
      ? await env.COVERS.get(coverFile, { onlyIf: conditions })
      : null;
    if (!object) {
      if (coverFile) {
        console.error(`Mapped cover is missing from the bucket: ${coverFile}`);
      }
      // Cached briefly, so that a newly added cover shows up soon.
      return jsonError("Cover not found", 404, "private, max-age=300");
    }

    const headers = new Headers({
      "Content-Type": "image/webp",
      // "private": shared caches must not serve this to callers without a key.
      "Cache-Control": "private, max-age=86400",
      ETag: object.httpEtag,
    });

    // R2 leaves out the body when the caller already has this version.
    if (!("body" in object)) return new Response(null, { status: 304, headers });
    return new Response((object as R2ObjectBody).body, { headers });
  } catch (error) {
    console.error("Failed to fetch album cover", error);
    return jsonError("Failed to fetch album cover", 500);
  }
};
