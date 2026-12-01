import "server-only";

import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  getYoutubeOAuthClientId,
  getYoutubeOAuthClientSecret,
} from "@/utils/constants/api";

const TOKEN_COOKIE = "ipod-youtube-music-tokens";
const OAUTH_STATE_COOKIE = "ipod-youtube-oauth-state";
const COOKIE_PATH = "/ipod";
const TOKEN_MAX_AGE = 30 * 24 * 60 * 60;

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const error = request.nextUrl.searchParams.get("error");
  const appRoot = new URL("/ipod", request.nextUrl.origin);

  if (error || !code || !state) {
    return NextResponse.redirect(appRoot);
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  cookieStore.delete(OAUTH_STATE_COOKIE);

  if (!expectedState || state !== expectedState) {
    return NextResponse.redirect(appRoot);
  }

  const [clientId, clientSecret] = await Promise.all([
    getYoutubeOAuthClientId(),
    getYoutubeOAuthClientSecret(),
  ]);

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(appRoot);
  }

  const redirectUri = `${request.nextUrl.origin}/ipod/api/youtube-music/callback`;
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const result = (await tokenResponse.json().catch(() => undefined)) as
    | {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        scope?: string;
      }
    | undefined;

  if (!tokenResponse.ok || !result?.access_token) {
    return NextResponse.redirect(appRoot);
  }

  const tokens = {
    mode: "data-api" as const,
    access_token: result.access_token,
    refresh_token: result.refresh_token,
    expires_at: Date.now() + (result.expires_in ?? 3600) * 1000,
    scope: result.scope ?? "https://www.googleapis.com/auth/youtube.force-ssl",
  };

  cookieStore.set(TOKEN_COOKIE, JSON.stringify(tokens), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: COOKIE_PATH,
    maxAge: TOKEN_MAX_AGE,
  });

  return NextResponse.redirect(appRoot);
}
