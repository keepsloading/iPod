# iPod.js

An iPod Classic inspired music player for the web, with YouTube Music, Cover Flow, a click wheel, themes, and the Brick and Solitaire games.

[Open the live iPod](https://ipod-classic.aceso-6c492cb62d.workers.dev/ipod)

## Development

Requirements: Node.js 24 and pnpm 10.

```bash
pnpm install
pnpm dev
```

Open [http://127.0.0.1:3000/ipod](http://127.0.0.1:3000/ipod).

YouTube Music browsing works without OAuth credentials. To enable Google sign-in, create a Google OAuth web client and configure `YOUTUBE_OAUTH_CLIENT_ID` and `YOUTUBE_OAUTH_CLIENT_SECRET` for the app. For local development, put them in an ignored `.dev.vars` file:

```dotenv
YOUTUBE_OAUTH_CLIENT_ID=your-client-id
YOUTUBE_OAUTH_CLIENT_SECRET=your-client-secret
```

Register this callback URI in the OAuth client:

```text
http://127.0.0.1:3000/ipod/api/youtube-music/callback
```

For production, add the same values as Cloudflare Worker secrets. Google OAuth and YouTube API availability depend on the OAuth client and Google's policies.

## Unofficial project and asset use

This is an unofficial, non-commercial project inspired by the iPod. It is not affiliated with, endorsed by, sponsored by, or approved by Apple, Google, YouTube, or Cloudflare. We respect Apple's work and design. Apple names, logos, product imagery, and other Apple assets belong to Apple and are included only to identify the inspiration for this personal project.

**Apple assets are strictly non-commercial.** The project license applies to the project's code and does not grant permission to use Apple trademarks or artwork. Anyone forking, redistributing, or adapting this repository for commercial use must remove Apple assets and Apple branding from their version, or obtain the necessary written permission from Apple. A disclaimer does not replace a license or permission from the rights holder.

## Checks

```bash
pnpm type-check
pnpm lint
pnpm build
```

## Cloudflare deployment

The app is deployed to Cloudflare Workers with OpenNext. Merging or pushing to `master` runs the GitHub Actions deployment workflow using Node.js 24.22.1. Configure these repository secrets for that workflow:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Manual deployment:

```bash
pnpm cf-deploy
```

## Brave Android app

The `android-twa` directory contains the Brave Trusted Web Activity wrapper. Its GitHub Actions workflow builds an APK when Android app files change on `master`, or when run manually. A signed release requires the `TWA_KEYSTORE_BASE64`, `TWA_KEYSTORE_PASSWORD`, `TWA_KEY_ALIAS`, and `TWA_KEY_PASSWORD` repository secrets; without them the workflow produces an unsigned APK.

## License

MIT
