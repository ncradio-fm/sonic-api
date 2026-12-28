# **SONIC API - Album Cover Service**

A small API that returns an album cover image for a given artist. It runs on Cloudflare Pages and reads the covers from a Cloudflare R2 bucket.

## How It Works

1. `GET /api/album-cover?artist=<name>` is handled by a Pages Function (`functions/api/album-cover.ts`).
2. The artist name is normalized. Capital letters, accents, punctuation, spaces and the word "the" are ignored, and `&`, `+` and `and` mean the same.
3. The function looks the name up in `artistMapping.json` in the `ncr-covers` R2 bucket and returns the matching `.webp` file from the same bucket.
4. If there is no cover, it returns a 404 error.

The home page is a plain HTML file, `public/index.html`. There is no build step.

## Local Development

Requires Node.js 22.19 or newer.

```bash
git clone https://github.com/ncradio-fm/sonic-api
cd sonic-api
npm install
cp env-example .env         # then set API_KEY, see docs/api-key.md
npm run seed                # copy the covers into a local R2 bucket
npm run dev                 # http://localhost:8788
```

| Command | What it does |
|---|---|
| `npm run dev` | Runs the site and the API, as on Cloudflare |
| `npm run seed` | Fills the local R2 bucket; never touches the real one |
| `npm run mapping` | Lists the real bucket and writes a matching `artistMapping.json` |
| `npm test` | Unit tests |
| `npm run check` | Lint, type check, tests and a trial bundle of the API |
| `API_KEY=... tests/smoke.sh [url]` | Checks a running server |

## API

Every request needs the `x-api-key` header, also in local development.

```bash
curl -H "x-api-key: $API_KEY" \
  "https://sonic-api.ncradio.fm/api/album-cover?artist=The%20Beatles" -o cover.webp
```

From JavaScript, **on your server only**:

```js
const response = await fetch(
  `https://sonic-api.ncradio.fm/api/album-cover?artist=${encodeURIComponent(artist)}`,
  { headers: { "x-api-key": process.env.SONIC_API_KEY } },
);
if (response.status === 404) {
  // No cover: show your own placeholder.
} else if (response.ok) {
  const image = await response.arrayBuffer();
}
```

> Never put the key in a web page or an app: anyone could read it there.

| Status | Meaning |
|---|---|
| 200 | The cover, a `.webp` image |
| 304 | Your cached copy (`If-None-Match`) is still current |
| 400 | The `artist` parameter is missing |
| 401 | The API key is missing or incorrect |
| 404 | There is no cover for this artist |
| 500 | The cover could not be loaded |

Errors have a JSON body, such as `{"error":"Cover not found"}`.

## Documentation

- [Deploying to Cloudflare Pages](docs/deployment.md)
- [Creating, storing and replacing the API key](docs/api-key.md)
- [Adding artists and updating the mapping](docs/covers.md)

## License
This project is licensed under the MIT License. Feel free to use and modify it as per your needs.

## Author
Made by NikitaY.
© 2024-2027, [NikitaY.com](https://nikitay.com)
