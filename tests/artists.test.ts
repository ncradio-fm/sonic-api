import { describe, expect, it } from "vitest";
import { ALIASES, buildCoverIndex, normalizeArtistName } from "../lib/artists";
import mapping from "./fixtures/artistMapping.json";

const index = buildCoverIndex(mapping);
const lookup = (artist: string) => index.get(normalizeArtistName(artist));

describe("artist lookup", () => {
  it.each([
    ["The Beatles", "beatles.webp"],
    ["Mumford & Sons", "mumford-&-sons.webp"],
    ["Mumford and Sons", "mumford-&-sons.webp"],
    ["Florence + The Machine", "florence-and-machine.webp"],
    ["Mike + The Mechanics", "mike-+-mechanics.webp"],
    ["Guns N' Roses", "guns-n-roses.webp"],
    ["Bruce Hornsby & The Range", "bruce-hornsby-range.webp"],
    ["Dolores O'Riordan", "dolores-o'-riordan.webp"],
    ["Jack Peñate", "jack-penate.webp"],
    ["Maroon 5", "maroon5.webp"],
    ["Blink-182", "blink-182.webp"],
    ["REM", "r.e.m..webp"],
    ["Hall & Oates", "daryl-hall-&-john-oates.webp"],
    ["ELO", "elo-(electric-light-orchestra).webp"],
    ["Evanescence", "evanescense.webp"],
  ])("finds %s", (artist, file) => expect(lookup(artist)).toBe(file));

  it.each(["Nobody Special", "The The", "!!!", "Кино"])(
    "does not match %s",
    (artist) => expect(lookup(artist)).toBeUndefined(),
  );

  it("gives every mapped artist its own key", () => {
    const keys = mapping.artists.map((a) => normalizeArtistName(a.name));
    expect(keys.every(Boolean)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("only has aliases for artists in the mapping", () => {
    const names = new Set(mapping.artists.map((a) => a.name));
    expect(Object.values(ALIASES).filter((n) => !names.has(n))).toEqual([]);
  });
});
