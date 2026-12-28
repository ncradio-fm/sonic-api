import { expect, it } from "vitest";
import { generateMapping } from "../lib/generate-mapping";

it("matches the mapping to the files in the bucket", () => {
  const result = generateMapping(
    [
      "artistMapping.json",
      "not-found.webp",
      "r.e.m..webp",
      "fools-garden.webp",
      "new-band.webp",
      "guns-n-roses.webp",
      "guns-n'-roses.webp",
    ],
    {
      artists: [
        { name: "r.e.m.", coverFile: "r.e.m..webp" },
        { name: "fool's garden", coverFile: "fool's-garden.webp" },
        { name: "guns n roses", coverFile: "guns-n-roses.webp" },
        { name: "gone", coverFile: "gone.webp" },
      ],
    },
  );

  expect(result.mapping.artists).toEqual([
    { name: "fool's garden", coverFile: "fools-garden.webp" },
    { name: "guns n roses", coverFile: "guns-n-roses.webp" },
    { name: "new band", coverFile: "new-band.webp" },
    { name: "r.e.m.", coverFile: "r.e.m..webp" },
  ]);
  expect(result.added).toEqual(["fools-garden.webp", "new-band.webp"]);
  expect(result.duplicates).toEqual(["guns-n'-roses.webp"]);
  expect(result.missing).toEqual(["gone"]);
});
