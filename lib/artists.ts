export interface ArtistCover {
  name: string;
  coverFile: string;
}

export interface ArtistMapping {
  artists: ArtistCover[];
}

// Other names for artists in the mapping: alias -> name in artistMapping.json.
// Case, accents, punctuation, spaces, "the" and "&"/"+"/"and" are already
// handled by normalizeArtistName, so they don't need an alias.
export const ALIASES: Record<string, string> = {
  "bruce hornsby": "bruce hornsby range",
  "bruce hornsby & the range": "bruce hornsby range",
  "electric light orchestra": "elo (electric light orchestra)",
  elo: "elo (electric light orchestra)",
  evanescence: "evanescense",
  "guns and roses": "guns n roses",
  "hall & oates": "daryl hall & john oates",
  omd: "orchestral manoeuvres in dark",
  "p!nk": "pink",
  "steve miller band": "steve miller",
  "tom petty": "tom petty & heartbreakers",
};

/** Reduces an artist name to a key that is equal for all common spellings. */
export function normalizeArtistName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[&+]/g, " and ")
    .replace(/\bthe\b/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

/** Builds a lookup from normalized artist name to cover file. */
export function buildCoverIndex(mapping: ArtistMapping): Map<string, string> {
  const index = new Map<string, string>();

  for (const { name, coverFile } of mapping.artists) {
    index.set(normalizeArtistName(name), coverFile);
  }

  for (const [alias, name] of Object.entries(ALIASES)) {
    const key = normalizeArtistName(alias);
    const coverFile = index.get(normalizeArtistName(name));
    // A real entry in the mapping always wins over an alias.
    if (coverFile && !index.has(key)) index.set(key, coverFile);
  }

  return index;
}
