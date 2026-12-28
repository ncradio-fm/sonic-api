// Lists the covers in the R2 bucket and writes a matching artistMapping.json to
// the project folder. Only reads from the bucket; uploading is a separate step.
// Needs `npx wrangler login`. Use --local to read the local bucket instead.
import { writeFile } from "node:fs/promises";
import { getPlatformProxy } from "wrangler";
import { generateMapping } from "../lib/generate-mapping.ts";

const local = process.argv.includes("--local");
const { env, dispose } = await getPlatformProxy(
  local
    ? { remoteBindings: false }
    : { configPath: "scripts/wrangler.remote.jsonc" },
);

try {
  const files = [];
  let cursor;
  do {
    const page = await env.COVERS.list({ cursor });
    files.push(...page.objects.map((object) => object.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  const object = await env.COVERS.get("artistMapping.json");
  const current = object ? await object.json() : { artists: [] };
  const result = generateMapping(files, current);

  await writeFile(
    "artistMapping.json",
    JSON.stringify(result.mapping, null, 2) + "\n",
  );
  console.log(`${files.length} files in the bucket`);
  console.log(`${result.mapping.artists.length} artists in artistMapping.json`);
  console.log("New or renamed covers:", result.added);
  console.log("Skipped, artist already has a cover:", result.duplicates);
  console.log("Dropped, cover is not in the bucket:", result.missing);
} finally {
  await dispose();
}
