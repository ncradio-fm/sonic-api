# API key

Every request to the API must send the key in the `x-api-key` header. The server reads its key from a setting called `API_KEY`. If that isn't set, every request gets a 401.

## Where the key is stored

| Place | Where | Used by |
|---|---|---|
| Your computer | `.env` in the project folder | `npm run dev` |
| Cloudflare, production | Encrypted secret `API_KEY` | The live API |
| Cloudflare, preview | Encrypted secret `API_KEY` | Deployments of other branches, such as `dev` |
| The app that calls the API | That app's own server-side secrets | Requests to the API |

Use a different key for each environment. Then a key that leaks from your computer doesn't open the live API.

Never put a key in:

- git, including `wrangler.jsonc`, `env-example` and the docs
- browser code or a mobile app, where anyone can read it
- the `public/` folder, which is published as it is
- a chat, an issue or a screenshot

## Local key (`.env`)

Create `.env` with a new random key:

```bash
printf 'API_KEY=%s\n' "$(openssl rand -hex 32)" > .env
chmod 600 .env
```

This replaces an existing `.env`. The file should have one line, as in `env-example`:

```
API_KEY=<64 random characters>
```

Restart `npm run dev` after changing it.

> **`.env.local` wins over `.env`.** If you have both, the key in `.env.local` is used and the one in `.env` is ignored. Keep only one of them. A `.dev.vars` file turns off both.

Git ignores all of these files (`.env*` and `.dev.vars*` in `.gitignore`). To check:

```bash
git check-ignore -v .env
```

It should print the matching rule. No output means the file is **not** ignored.

## Cloudflare secrets

Store the production key in a password manager as well: Cloudflare never shows a secret again after you save it.

### With Wrangler

```bash
npx wrangler login    # once

# Copies a new key to the clipboard without showing it (macOS).
openssl rand -hex 32 | tr -d '\n' | pbcopy

# Paste the key when asked.
npx wrangler pages secret put API_KEY --project-name sonic-api --env production
```

Repeat the last two commands with `--env preview` for the preview key. Without `--env`, Wrangler uses production.

List the secrets that are set (names only):

```bash
npx wrangler pages secret list --project-name sonic-api --env production
```

### In the dashboard

1. Go to **Workers & Pages** and select the project.
2. Go to **Settings > Variables and Secrets** and choose **Production** or **Preview**.
3. Select **Add**, enter `API_KEY` and paste the key.
4. Select **Encrypt** (type **Secret**), then **Save**.

Don't use the type **Text**: anyone with access to the dashboard can read it, and `wrangler.jsonc` overrides plain variables, so the key could disappear with the next deployment.

### Deploy afterwards

A new or changed secret only applies to **new deployments**. See [Releasing](deployment.md#releasing).

## Testing with curl

For the local server, use `http://localhost:8788` instead of `https://sonic-api.ncradio.fm`.

**Without a key**, this must print `401`:

```bash
curl -s -o /dev/null -w '%{http_code}\n' \
  "https://sonic-api.ncradio.fm/api/album-cover?artist=adele"
```

**With the key**, this must print `200 image/webp` and save the cover:

```bash
read -rs API_KEY    # paste the key and press Enter, nothing is shown
curl -s -o cover.webp -w '%{http_code} %{content_type}\n' \
  -H "x-api-key: $API_KEY" \
  "https://sonic-api.ncradio.fm/api/album-cover?artist=adele"
```

`read` keeps the key out of your shell history. Change the request to see the other answers: a wrong key gives `401`, `artist=nobody` gives `404`, and leaving out `artist` gives `400`. To see the headers and the error text, use `curl -i` without `-o` and `-w`.

Run `unset API_KEY` when you're done.

## Replacing the key

Replace the key if it may have leaked, if someone with access leaves, or if it is short or guessable.

The API accepts one key at a time, so callers get a 401 between steps 3 and 4. Do them right after each other.

1. Create a new key and save it in your password manager.
2. Set it as the `API_KEY` secret in Cloudflare, as described above. The live API still uses the old key.
3. Deploy, and wait until the deployment is live.
4. Update the key in every app that calls the API.
5. Check both keys. The new one should print `200` and the old one `401`:

   ```bash
   read -rs KEY    # paste the key and press Enter, nothing is shown
   printf 'header = "x-api-key: %s"\n' "$KEY" | curl -s --config - \
     -o /dev/null -w '%{http_code}\n' \
     "https://sonic-api.ncradio.fm/api/album-cover?artist=adele"
   unset KEY
   ```

If the key **leaked**, also delete older deployments in the dashboard. They stay reachable at their own `<id>.sonic-api.pages.dev` address with the settings they were deployed with, which can include the old key. For the same reason, don't roll back to one of them.

If a key was ever committed to git, replace it. Deleting it in a later commit isn't enough, because it stays in the history.

## What the key doesn't protect

The images are also public at `https://covers.ncradio.fm`, without a key. The key only controls who can use the API.
