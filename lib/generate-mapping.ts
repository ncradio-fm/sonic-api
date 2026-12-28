import {
  normalizeArtistName,
  type ArtistCover,
  type ArtistMapping,
} from "./artists.ts";

/**
 * Builds a mapping that matches the files in the bucket. Artist names that are
 * already in the current mapping are kept, new ones come from the file name.
 */
export function generateMapping(files: string[], current: ArtistMapping) {
  const covers = files.filter(
    (file) => file.endsWith(".webp") && file !== "not-found.webp",
  );
  const available = new Set(covers);
  const artists = new Map<string, ArtistCover>();
  const added: string[] = [];
  const duplicates: string[] = [];

  for (const artist of current.artists) {
    if (!available.has(artist.coverFile)) continue;
    artists.set(normalizeArtistName(artist.name), artist);
  }

  const used = new Set([...artists.values()].map((a) => a.coverFile));
  const oldNames = new Map(
    current.artists.map((a) => [normalizeArtistName(a.name), a.name]),
  );

  for (const coverFile of covers.sort()) {
    if (used.has(coverFile)) continue;
    const fromFile = coverFile.replace(/\.webp$/, "").replaceAll("-", " ");
    const key = normalizeArtistName(fromFile);
    if (artists.has(key)) {
      duplicates.push(coverFile);
      continue;
    }
    artists.set(key, { name: oldNames.get(key) ?? fromFile, coverFile });
    added.push(coverFile);
  }

  const missing = current.artists
    .filter((a) => !artists.has(normalizeArtistName(a.name)))
    .map((a) => a.name);

  return {
    mapping: {
      artists: [...artists.values()].sort((a, b) =>
        a.name.localeCompare(b.name, "en"),
      ),
    },
    added,
    duplicates,
    missing,
  };
}
