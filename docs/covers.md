# Covers

The covers and the list of artists are in the R2 bucket `ncr-covers`, so changing them needs no deployment. The images are also public at `https://covers.ncradio.fm/<file>`.

| File | Purpose |
|---|---|
| `artistMapping.json` | Links artist names to files |
| `not-found.webp` | A placeholder that apps can use. The API itself returns a 404 error instead |
| `<artist-name>.webp` | One cover per artist |

## Adding an artist

1. Upload the cover as `.webp`. Use lowercase letters, digits and hyphens for the name, such as `foo-fighters.webp`.
2. Add the artist to `artistMapping.json`:

   ```json
   { "name": "foo fighters", "coverFile": "foo-fighters.webp" }
   ```

3. Upload `artistMapping.json` to the bucket. The API picks it up within about 5 minutes.

Capital letters, accents, punctuation, spaces and "the" don't matter in names, and `&`, `+` and `and` mean the same. For really different names, such as "ELO", add an alias to `ALIASES` in `lib/artists.ts`. That does need a deployment.

## Generating the mapping

Instead of editing by hand, you can build the mapping from the files in the bucket:

```bash
npx wrangler login    # once
npm run mapping
```

This only reads from the bucket. It writes `artistMapping.json` to the project folder, replacing the one there, and lists:

- **New or renamed covers:** names come from the file name, so check them
- **Skipped:** a second file for an artist that already has a cover
- **Dropped:** artists whose cover isn't in the bucket

Check the file, then upload it in the dashboard or with:

```bash
npx wrangler r2 object put ncr-covers/artistMapping.json \
  --file artistMapping.json --content-type application/json \
  --jurisdiction eu --remote
```

This replaces the live mapping, so keep a copy of the old one: `curl -o old-mapping.json https://covers.ncradio.fm/artistMapping.json`.

Git ignores the generated file, because the bucket has the real one.
