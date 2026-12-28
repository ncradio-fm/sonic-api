// Copies the mapping and all covers from the public covers domain into the
// local R2 bucket used by `npm run dev`. Never touches the real bucket.
import { getPlatformProxy } from "wrangler";

const SOURCE = "https://covers.ncradio.fm";

const { env, dispose } = await getPlatformProxy({ remoteBindings: false });

async function copy(file) {
  const response = await fetch(`${SOURCE}/${encodeURIComponent(file)}`);
  if (!response.ok) {
    console.warn(`Skipped ${file}: HTTP ${response.status}`);
    return;
  }
  const body = await response.arrayBuffer();
  await env.COVERS.put(file, body);
  return body;
}

try {
  const mapping = await copy("artistMapping.json");
  if (!mapping) throw new Error("Could not download the artist mapping");
  const { artists } = JSON.parse(new TextDecoder().decode(mapping));
  const files = artists.map((a) => a.coverFile);
  const total = files.length;

  const worker = async () => {
    for (let file = files.pop(); file; file = files.pop()) await copy(file);
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  console.log(`Done, processed ${total} covers.`);
} finally {
  await dispose();
}
