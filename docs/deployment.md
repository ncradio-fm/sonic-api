# Deploying to Cloudflare Pages

## What runs where

| Part | Source | On Cloudflare |
|---|---|---|
| Home page | `public/` | Static files, no build step |
| API | `functions/api/album-cover.ts` | Pages Function at `/api/album-cover` |
| Covers and `artistMapping.json` | Not in git | R2 bucket `ncr-covers` (EU) |

The API reaches the bucket through a binding called `COVERS`, set in `wrangler.jsonc`. It needs no R2 access keys.

## Moving the live site to this version

The live site, `sonic-api.ncradio.fm`, was built from another repository (`ncradio-fm/sonic-api-private`) with the deprecated `@cloudflare/next-on-pages` adapter. Set this version up as a second Pages project, test it, and only then move the address. The old project keeps running until then.

1. **Create the new project:** follow [First setup](#first-setup). Use the same API key as the old project for now, so that apps don't need a change when the address moves.
2. **Test it** on its `pages.dev` address: see [Checking a deployment](#checking-a-deployment).
3. **Move the address.** The API is unreachable for a short time, so pick a quiet moment.
   1. Old project: under **Custom domains**, remove `sonic-api.ncradio.fm`. If its CNAME record is still in the DNS records of `ncradio.fm`, delete it.
   2. New project: under **Custom domains**, add `sonic-api.ncradio.fm`.
4. **Test again** on `https://sonic-api.ncradio.fm`.
5. **Replace the key.** The old one was committed to `sonic-api-private`: see [Replacing the key](api-key.md#replacing-the-key).
6. After a few days without problems, delete the old Pages project and archive its repository.

To go back, do step 3 the other way round.

What is different for apps that call the API:

- If there is no cover, the answer is a **404** error instead of a placeholder image.
- Old image links such as `https://sonic-api.ncradio.fm/covers/adele.webp` are redirected to `covers.ncradio.fm` by `public/_redirects`.

## First setup

### 1. Check `wrangler.jsonc`

- `name` must be the name of the Pages project. To see your projects: `npx wrangler pages project list`.
- **This file overrides the dashboard.** Plain variables and bindings belong here. Secrets are the exception: they never go in this file.

### 2. Connect the repository

1. In the Cloudflare dashboard, go to **Workers & Pages > Create application** and continue to Pages.
2. Choose **Import an existing Git repository** and select `ncradio-fm/sonic-api`.

A project created this way can't be changed to direct upload later, or the other way round.

### 3. Build settings

| Setting | Value |
|---|---|
| Production branch | `main` |
| Framework preset | None |
| Build command | Leave empty |
| Build output directory | `public` |
| Build system version | 3 |

Cloudflare bundles the API in `functions/` by itself. `.node-version` selects Node.js 22.

### 4. Set the API key

Add `API_KEY` as an encrypted secret for production **and** preview: see [Cloudflare secrets](api-key.md#cloudflare-secrets). Then deploy again: a secret only applies to new deployments. Until then, every request gets a 401.

### 5. Check the bucket

`ncr-covers` must contain `artistMapping.json` and the covers. See [Covers](covers.md).

## Releasing

Run all checks first:

```bash
npm run check
```

Then push. Cloudflare deploys automatically:

| Push to | Result |
|---|---|
| `dev` or another branch | Preview at `https://<branch>.sonic-api.pages.dev` |
| `main` | Production |

So test on `dev`, then merge `dev` into `main`.

To deploy again without a code change, for example after changing a secret, push an empty commit:

```bash
git commit --allow-empty -m "Redeploy" && git push
```

### Without git

This uploads your local files directly, including uncommitted changes:

```bash
npx wrangler pages deploy --branch dev     # preview
npx wrangler pages deploy --branch main    # production
```

## Checking a deployment

To try single requests by hand, see [Testing with curl](api-key.md#testing-with-curl).

The smoke test checks that the API refuses requests without a key, then requests ten artists. It fails if anything is wrong:

```bash
read -rs API_KEY && export API_KEY    # paste the key and press Enter
tests/smoke.sh https://sonic-api.ncradio.fm
unset API_KEY
```

Watch the live logs:

```bash
npx wrangler pages deployment tail --project-name sonic-api --environment production
```

## Rolling back

In the dashboard, open the project's **All deployments** list, open the three-dot menu of an earlier production deployment and select **Rollback to this deployment**.

A rollback doesn't change the R2 bucket. If you replaced the API key, don't roll back to a deployment from before that.

## Troubleshooting

| Problem | Likely cause |
|---|---|
| 401 on every request | `API_KEY` isn't set for this environment, or was set after the last deployment. The log then says `API_KEY is not set` |
| 401 in local development | `.env.local` overrides `.env`: see [Local key](api-key.md#local-key-env) |
| 500 on every request | The `COVERS` binding or `artistMapping.json` is missing. The log has the reason |
| 500 locally only | The local bucket is empty: run `npm run seed` |
| 404 for a known artist | The artist or file is missing: see [Covers](covers.md) |
| An HTML page instead of an API response | The Function wasn't deployed. Check that `functions/` is in the project's root folder |
| `Not logged in` from Wrangler | Run `npx wrangler login` |
