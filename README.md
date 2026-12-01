<div align="center">

# iPod.js

**The iPod Classic, rebuilt for the streaming era.**

Spotify, Apple Music, and YouTube Music in a pixel-perfect iPod Classic, complete with click wheel, games, and themes.

[Try it live](https://tannerv.com/ipod)

![ipod](https://user-images.githubusercontent.com/21055469/71572818-c877a780-2a95-11ea-9e4e-6b0476ff172b.gif)

</div>

---

## Quick Start

```bash
pnpm install
pnpm dev
```

On first run, YouTube Music needs no preconfigured secrets. Spotify and Apple Music require their own credentials; you can skip those if you only plan to use YouTube Music.

Visit **[http://127.0.0.1:3000/ipod](http://127.0.0.1:3000/ipod)** to start.

> Use `127.0.0.1` instead of `localhost`. Spotify's redirect URIs require it.

## YouTube Music

YouTube Music support uses the unofficial `youtubei.js` API and Google's OAuth device authorization flow. It does not ask for your Google password or read browser cookies. Google access and service availability are not guaranteed: this unofficial integration may break, and Google may change or restrict it.

The OAuth client requests the scopes `http://gdata.youtube.com` and `https://www.googleapis.com/auth/youtube-paid-content`. Review Google's consent screen carefully and only authorize if you are comfortable with the requested access. The app keeps OAuth tokens in an `HttpOnly` cookie scoped to `/ipod`; signing out clears the local tokens and requests revocation from Google. If revocation fails, remove the app from [Google Account third-party connections](https://myaccount.google.com/connections).

## Secrets

Spotify and Apple Music credentials can be managed with [Cloudflare Secrets Store](https://developers.cloudflare.com/secrets-store/). YouTube Music uses Google's device authorization and does not require a Cloudflare secret.

### First-time setup

Running `pnpm dev` prompts for configured secrets. If using YouTube Music only, no secret setup is needed. To configure Spotify or Apple Music, run:

```bash
pnpm sync-dev-vars
```

You'll need the following values:

| Secret                  | How to get it                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `SPOTIFY_CLIENT_ID`     | Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)  |
| `SPOTIFY_CLIENT_SECRET` | Same Spotify app — copy the Client Secret                                                    |
| `APPLE_DEVELOPER_TOKEN` | See the [Apple Music JWT Generator](https://github.com/tvillarete/apple-music-jwt-generator) |

### Spotify redirect URI

Add `http://127.0.0.1:3000/ipod` as a redirect URI in your Spotify app settings. Must be `127.0.0.1`, not `localhost`.

### Updating secrets

To update local secret values at any time:

```bash
pnpm sync-dev-vars
```

## Deployment

Deployed on [Cloudflare Workers](https://workers.cloudflare.com/) via [OpenNext](https://opennext.js.org/cloudflare).

For Cloudflare Workers Builds, connect this GitHub repository, select the branch to deploy, and use:

- Build command: `pnpm build && pnpm exec opennextjs-cloudflare build`
- Deploy command: `pnpm exec opennextjs-cloudflare deploy`

YouTube Music does not require Cloudflare secrets. Keep Preview builds disabled unless you also configure a preview deployment.

```bash
pnpm build                        # Next.js + Serwist service worker
npx opennextjs-cloudflare build   # Bundle for Cloudflare Workers
npx opennextjs-cloudflare deploy  # Deploy to production
```

For Spotify or Apple Music, configure the required credentials in your own [Cloudflare Secrets Store](https://developers.cloudflare.com/secrets-store/) and bind them in `wrangler.jsonc`. YouTube Music does not need these secrets.

## Built With

Next.js, React, TypeScript, Styled Components, Motion.

## License

MIT

---

<div align="center">

**[Tanner Villarete](https://tannerv.com)** · [LinkedIn](http://linkedin.com/in/tvillarete)

[![GitHub stars](https://img.shields.io/github/stars/tvillarete/ipod-classic-js?style=social)](https://github.com/tvillarete/ipod-classic-js/stargazers)

</div>
