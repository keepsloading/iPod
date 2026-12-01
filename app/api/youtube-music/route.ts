import "server-only";

import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  ClientType,
  Innertube,
  YTNodes,
  type OAuth2Tokens,
} from "youtubei.js/cf-worker";
import {
  getYoutubeOAuthClientId,
  getYoutubeOAuthClientSecret,
} from "@/utils/constants/api";

const TOKEN_COOKIE = "ipod-youtube-music-tokens";
const DEVICE_COOKIE = "ipod-youtube-music-device";
const OAUTH_STATE_COOKIE = "ipod-youtube-oauth-state";
const COOKIE_PATH = "/ipod";
const TOKEN_MAX_AGE = 30 * 24 * 60 * 60;

type DataApiTokens = {
  mode: "data-api";
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  scope?: string;
};

type StoredTokens = OAuth2Tokens | DataApiTokens;

const isDataApiTokens = (tokens?: StoredTokens): tokens is DataApiTokens =>
  !!tokens &&
  "mode" in tokens &&
  tokens.mode === "data-api" &&
  typeof tokens.access_token === "string";

const isValidStoredTokens = (tokens?: StoredTokens): boolean => {
  if (!tokens) return false;
  if (isDataApiTokens(tokens)) return !!tokens.access_token;
  return !!(tokens.access_token && tokens.refresh_token && tokens.expiry_date);
};

type DeviceState = {
  client: { client_id: string; client_secret: string };
  device_code: string;
  interval: number;
  expires_at: number;
};

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: COOKIE_PATH,
  maxAge,
});

const readJsonCookie = <T>(value?: string): T | undefined => {
  if (!value) return undefined;
  try {
    return JSON.parse(value) as T;
  } catch {
    return undefined;
  }
};

const createClient = async (tokens: OAuth2Tokens) => {
  const innertube = await Innertube.create({
    client_type: ClientType.TV,
    retrieve_player: false,
  });
  let updatedTokens: OAuth2Tokens | undefined;
  innertube.session.on("update-credentials", ({ credentials }) => {
    updatedTokens = credentials;
  });
  await innertube.session.signIn(tokens);
  return { innertube, getUpdatedTokens: () => updatedTokens };
};

const createPublicMusicClient = () =>
  Innertube.create({
    client_type: ClientType.WEB,
    retrieve_player: false,
  });

const writeTokens = async (tokens: OAuth2Tokens) => {
  const cookieStore = await cookies();
  cookieStore.set(
    TOKEN_COOKIE,
    JSON.stringify(tokens),
    cookieOptions(TOKEN_MAX_AGE)
  );
  cookieStore.delete(DEVICE_COOKIE);
};

const getSong = (
  item: YTNodes.MusicResponsiveListItem | YTNodes.MusicTwoRowItem
): MediaApi.Song | undefined => {
  const videoId =
    item instanceof YTNodes.MusicResponsiveListItem
      ? (item.id ?? item.endpoint?.payload?.videoId)
      : item.endpoint?.payload?.videoId;

  if (typeof videoId !== "string" || !videoId) return undefined;

  const isResponsive = item instanceof YTNodes.MusicResponsiveListItem;
  const title = isResponsive ? item.title : item.title.toString();
  const artistName = item.artists?.map((artist) => artist.name).join(", ");
  const albumName = isResponsive ? item.album?.name : undefined;
  const duration = isResponsive ? (item.duration?.seconds ?? 0) : 0;
  const thumbnails = isResponsive ? item.thumbnails : item.thumbnail;
  const artworkUrl = thumbnails.at(-1)?.url;

  return {
    id: videoId,
    name: title ?? "Unknown track",
    artistName,
    albumName,
    duration,
    trackNumber: 0,
    url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
    artwork: artworkUrl ? { url: artworkUrl } : undefined,
  };
};

const getSongs = (
  items: Iterable<YTNodes.MusicResponsiveListItem | YTNodes.MusicTwoRowItem>
) => {
  const songs = new Map<string, MediaApi.Song>();
  for (const item of items) {
    const song = getSong(item);
    if (song) songs.set(song.id, song);
  }
  return Array.from(songs.values());
};

const getPlaylist = (
  item: YTNodes.MusicTwoRowItem | YTNodes.MusicResponsiveListItem
) => {
  const id =
    item instanceof YTNodes.MusicResponsiveListItem
      ? (item.id ?? item.endpoint?.payload?.browseId)
      : (item.id ?? item.endpoint?.payload?.browseId);
  if (typeof id !== "string" || !id) return undefined;

  const title =
    item instanceof YTNodes.MusicResponsiveListItem
      ? item.title
      : item.title.toString();
  const artwork =
    item instanceof YTNodes.MusicResponsiveListItem
      ? item.thumbnails.at(-1)?.url
      : item.thumbnail.at(-1)?.url;
  const curatorName =
    item instanceof YTNodes.MusicResponsiveListItem
      ? (item.author?.name ??
        item.artists?.map((artist) => artist.name).join(", "))
      : (item.author?.name ??
        item.artists?.map((artist) => artist.name).join(", "));

  return {
    id,
    name: title ?? "Untitled playlist",
    curatorName: curatorName ?? "YouTube Music",
    url: `https://music.youtube.com/playlist?list=${encodeURIComponent(id)}`,
    artwork: artwork ? { url: artwork } : undefined,
    songs: [],
  } satisfies MediaApi.Playlist;
};

const getAlbum = (
  item: YTNodes.MusicTwoRowItem | YTNodes.MusicResponsiveListItem
): MediaApi.Album | undefined => {
  const id = item.id ?? item.endpoint?.payload?.browseId;
  if (typeof id !== "string" || !id) return undefined;
  const responsive = item instanceof YTNodes.MusicResponsiveListItem;
  const artwork = responsive
    ? item.thumbnails.at(-1)?.url
    : item.thumbnail.at(-1)?.url;
  const artistName = item.artists?.map((artist) => artist.name).join(", ");
  return {
    id,
    name: responsive ? (item.title ?? "Untitled album") : item.title.toString(),
    artistName,
    url: `https://music.youtube.com/playlist?list=${encodeURIComponent(id)}`,
    artwork: artwork ? { url: artwork } : undefined,
    songs: [],
  };
};

const getArtist = (
  item: YTNodes.MusicTwoRowItem | YTNodes.MusicResponsiveListItem
): MediaApi.Artist | undefined => {
  const id = item.id ?? item.endpoint?.payload?.browseId;
  if (typeof id !== "string" || !id) return undefined;
  const responsive = item instanceof YTNodes.MusicResponsiveListItem;
  const artwork = responsive
    ? item.thumbnails.at(-1)?.url
    : item.thumbnail.at(-1)?.url;
  return {
    id,
    name: responsive ? (item.title ?? "Unknown artist") : item.title.toString(),
    url: `https://music.youtube.com/channel/${encodeURIComponent(id)}`,
    artwork: artwork ? { url: artwork } : undefined,
  };
};

const getLibraryItems = async (innertube: Innertube) => {
  const library = await innertube.music.getLibrary();
  const items: (YTNodes.MusicResponsiveListItem | YTNodes.MusicTwoRowItem)[] =
    [];
  for (const section of library.contents ?? []) {
    const sectionItems =
      section instanceof YTNodes.Grid
        ? section.contents
        : section instanceof YTNodes.MusicShelf
          ? section.contents
          : [];
    for (const item of sectionItems) {
      if (
        item instanceof YTNodes.MusicResponsiveListItem ||
        item instanceof YTNodes.MusicTwoRowItem
      ) {
        items.push(item);
      }
    }
  }
  return items;
};

const extractTvPlaylists = (items: unknown[]): MediaApi.Playlist[] => {
  const playlists: MediaApi.Playlist[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const record = item as {
      id?: unknown;
      content_id?: unknown;
      title?: { toString?: () => string } | string;
      metadata?: { title?: { toString?: () => string } | string };
      thumbnails?: { url?: string }[];
      content_image?: {
        primary_thumbnail?: { image?: { url?: string }[] };
        image?: { url?: string }[];
      };
    };
    const id =
      typeof record.id === "string"
        ? record.id
        : typeof record.content_id === "string"
          ? record.content_id
          : undefined;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const title =
      typeof record.title === "string"
        ? record.title
        : (record.title?.toString?.() ??
          (typeof record.metadata?.title === "string"
            ? record.metadata.title
            : record.metadata?.title?.toString?.()));
    const artwork =
      record.thumbnails?.at(-1)?.url ??
      record.content_image?.primary_thumbnail?.image?.[0]?.url ??
      record.content_image?.image?.[0]?.url;
    playlists.push({
      id,
      name: title ?? "Untitled playlist",
      curatorName: "YouTube Music",
      url: `https://music.youtube.com/playlist?list=${encodeURIComponent(id)}`,
      artwork: artwork ? { url: artwork } : undefined,
      songs: [],
    });
  }
  return playlists;
};

const extractTvSongs = (items: unknown[]): MediaApi.Song[] => {
  const songs: MediaApi.Song[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const record = item as {
      id?: unknown;
      video_id?: unknown;
      title?: { toString?: () => string } | string;
      author?: { name?: string };
      duration?: { seconds?: number };
      thumbnails?: { url?: string }[];
    };
    const videoId =
      typeof record.id === "string"
        ? record.id
        : typeof record.video_id === "string"
          ? record.video_id
          : undefined;
    if (!videoId || seen.has(videoId)) continue;
    seen.add(videoId);
    const name =
      typeof record.title === "string"
        ? record.title
        : (record.title?.toString?.() ?? "Unknown track");
    const artworkUrl = record.thumbnails?.at(-1)?.url;
    songs.push({
      id: videoId,
      name,
      artistName: record.author?.name,
      duration: record.duration?.seconds ?? 0,
      trackNumber: 0,
      url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      artwork: artworkUrl ? { url: artworkUrl } : undefined,
    });
  }
  return songs;
};

const getTvLibraryFallback = async (innertube: Innertube) => {
  const [feed, library] = await Promise.all([
    innertube.getPlaylists().catch(() => undefined),
    innertube.getLibrary().catch(() => undefined),
  ]);
  return {
    songs: extractTvSongs(library?.liked_videos?.contents ?? []),
    playlists: extractTvPlaylists([
      ...(feed?.playlists ?? []),
      ...(library?.playlists ?? []),
      ...(library?.playlists_section?.contents ?? []),
    ]),
  };
};

const getExploreCatalog = async (publicClient: Innertube) => {
  const explore = await publicClient.music.getExplore();
  const items: (YTNodes.MusicResponsiveListItem | YTNodes.MusicTwoRowItem)[] =
    [];
  for (const section of explore.sections ?? []) {
    if ("contents" in section && Array.isArray(section.contents)) {
      for (const item of section.contents) {
        if (
          item instanceof YTNodes.MusicResponsiveListItem ||
          item instanceof YTNodes.MusicTwoRowItem
        ) {
          items.push(item);
        }
      }
    }
  }

  const songs = getSongs(
    items.filter(
      (item) =>
        item.item_type === "song" ||
        item.item_type === "video" ||
        item.item_type === "non_music_track"
    )
  );
  const albums = items
    .filter((item) => item.item_type === "album")
    .map(getAlbum)
    .filter((item): item is NonNullable<typeof item> => !!item);

  const artistsMap = new Map<string, MediaApi.Artist>();
  for (const item of items) {
    const artworkUrl =
      item instanceof YTNodes.MusicResponsiveListItem
        ? item.thumbnails.at(-1)?.url
        : item.thumbnail.at(-1)?.url;
    for (const artist of item.artists ?? []) {
      const id = artist.channel_id;
      if (id && artist.name && !artistsMap.has(id)) {
        artistsMap.set(id, {
          id,
          name: artist.name,
          url: `https://music.youtube.com/channel/${encodeURIComponent(id)}`,
          artwork: artworkUrl ? { url: artworkUrl } : undefined,
        });
      }
    }
  }

  return {
    songs,
    albums,
    artists: Array.from(artistsMap.values()),
  };
};

const parseIsoDurationSeconds = (iso?: string): number => {
  if (!iso) return 0;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  return (
    Number(match[1] ?? 0) * 3600 +
    Number(match[2] ?? 0) * 60 +
    Number(match[3] ?? 0)
  );
};

const getValidDataApiToken = async (
  tokens: DataApiTokens
): Promise<{ accessToken: string; updatedTokens?: DataApiTokens }> => {
  if (Date.now() < tokens.expires_at - 60_000) {
    return { accessToken: tokens.access_token };
  }
  if (!tokens.refresh_token) {
    return { accessToken: tokens.access_token };
  }
  const [clientId, clientSecret] = await Promise.all([
    getYoutubeOAuthClientId(),
    getYoutubeOAuthClientSecret(),
  ]);
  if (!clientId || !clientSecret) {
    return { accessToken: tokens.access_token };
  }
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: tokens.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const result = (await response.json().catch(() => undefined)) as
    | { access_token?: string; expires_in?: number }
    | undefined;
  if (!response.ok || !result?.access_token) {
    throw new Error("YouTube session expired. Please sign in again.");
  }
  const updatedTokens: DataApiTokens = {
    mode: "data-api",
    access_token: result.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: Date.now() + (result.expires_in ?? 3600) * 1000,
    scope: tokens.scope,
  };
  return { accessToken: updatedTokens.access_token, updatedTokens };
};

const fetchDataApiPlaylists = async (
  accessToken: string
): Promise<MediaApi.Playlist[]> => {
  const [playlistsRes, channelsRes] = await Promise.all([
    fetch(
      "https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=50",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    ),
    fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    ).catch(() => undefined),
  ]);

  const playlists: MediaApi.Playlist[] = [];
  if (playlistsRes.ok) {
    const json = (await playlistsRes.json()) as {
      items?: Array<{
        id?: string;
        snippet?: {
          title?: string;
          channelTitle?: string;
          thumbnails?: Record<string, { url?: string }>;
        };
      }>;
    };
    for (const item of json.items ?? []) {
      if (!item.id) continue;
      const thumbs = item.snippet?.thumbnails;
      const artworkUrl =
        thumbs?.high?.url ?? thumbs?.medium?.url ?? thumbs?.default?.url;
      playlists.push({
        id: item.id,
        name: item.snippet?.title ?? "Untitled playlist",
        curatorName: item.snippet?.channelTitle ?? "YouTube",
        url: `https://music.youtube.com/playlist?list=${encodeURIComponent(item.id)}`,
        artwork: artworkUrl ? { url: artworkUrl } : undefined,
        songs: [],
      });
    }
  } else if (playlistsRes.status !== 404) {
    const errText = await playlistsRes.text().catch(() => "");
    throw new Error(
      `YouTube Data API error (${playlistsRes.status}): ${errText}`
    );
  }

  if (channelsRes?.ok) {
    const chJson = (await channelsRes.json().catch(() => undefined)) as
      | {
          items?: Array<{
            contentDetails?: {
              relatedPlaylists?: { likes?: string };
            };
          }>;
        }
      | undefined;
    const likesId = chJson?.items?.[0]?.contentDetails?.relatedPlaylists?.likes;
    if (likesId && !playlists.some((p) => p.id === likesId)) {
      playlists.unshift({
        id: likesId,
        name: "Liked Music & Videos",
        curatorName: "YouTube",
        url: `https://music.youtube.com/playlist?list=${encodeURIComponent(likesId)}`,
        songs: [],
      });
    }
  }

  return playlists;
};

const fetchDataApiPlaylist = async (
  accessToken: string,
  playlistId: string
): Promise<MediaApi.Playlist> => {
  const [metaRes, itemsRes] = await Promise.all([
    fetch(
      `https://www.googleapis.com/youtube/v3/playlists?part=snippet&id=${encodeURIComponent(playlistId)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    ),
    fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(playlistId)}&maxResults=50`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    ),
  ]);
  if (!itemsRes.ok) {
    throw new Error(`YouTube Data API playlist error (${itemsRes.status})`);
  }
  const metaJson = (await metaRes.json().catch(() => undefined)) as
    | {
        items?: Array<{
          snippet?: {
            title?: string;
            channelTitle?: string;
            thumbnails?: Record<string, { url?: string }>;
          };
        }>;
      }
    | undefined;
  const itemsJson = (await itemsRes.json()) as {
    items?: Array<{
      snippet?: {
        title?: string;
        videoOwnerChannelTitle?: string;
        thumbnails?: Record<string, { url?: string }>;
        resourceId?: { videoId?: string };
      };
      contentDetails?: { videoId?: string };
    }>;
  };
  const videoIds = (itemsJson.items ?? [])
    .map((i) => i.contentDetails?.videoId ?? i.snippet?.resourceId?.videoId)
    .filter((id): id is string => !!id);

  const durations = new Map<string, number>();
  if (videoIds.length > 0) {
    const videosRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(videoIds.slice(0, 50).join(","))}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    ).catch(() => undefined);
    if (videosRes?.ok) {
      const videosJson = (await videosRes.json().catch(() => undefined)) as
        | {
            items?: Array<{
              id?: string;
              contentDetails?: { duration?: string };
            }>;
          }
        | undefined;
      for (const v of videosJson?.items ?? []) {
        if (v.id) {
          durations.set(
            v.id,
            parseIsoDurationSeconds(v.contentDetails?.duration)
          );
        }
      }
    }
  }

  const songs: MediaApi.Song[] = [];
  for (const item of itemsJson.items ?? []) {
    const videoId =
      item.contentDetails?.videoId ?? item.snippet?.resourceId?.videoId;
    if (!videoId) continue;
    const thumbs = item.snippet?.thumbnails;
    const artworkUrl =
      thumbs?.high?.url ?? thumbs?.medium?.url ?? thumbs?.default?.url;
    songs.push({
      id: videoId,
      name: item.snippet?.title ?? "Unknown track",
      artistName: item.snippet?.videoOwnerChannelTitle,
      duration: durations.get(videoId) ?? 0,
      trackNumber: 0,
      url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      artwork: artworkUrl ? { url: artworkUrl } : undefined,
    });
  }

  const meta = metaJson?.items?.[0]?.snippet;
  const metaThumbs = meta?.thumbnails;
  const metaArtwork =
    metaThumbs?.high?.url ??
    metaThumbs?.medium?.url ??
    metaThumbs?.default?.url;

  return {
    id: playlistId,
    name: meta?.title ?? "YouTube Music playlist",
    curatorName: meta?.channelTitle ?? "YouTube",
    url: `https://music.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`,
    artwork: metaArtwork ? { url: metaArtwork } : songs[0]?.artwork,
    songs,
  };
};

const fetchDataApiLikedSongs = async (
  accessToken: string
): Promise<MediaApi.Song[]> => {
  const songs: MediaApi.Song[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      part: "snippet,contentDetails",
      myRating: "like",
      maxResults: "50",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${params}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!response.ok) {
      throw new Error(`YouTube liked videos error (${response.status})`);
    }
    const result = (await response.json()) as {
      nextPageToken?: string;
      items?: Array<{
        id?: string;
        snippet?: {
          title?: string;
          channelTitle?: string;
          thumbnails?: Record<string, { url?: string }>;
        };
        contentDetails?: { duration?: string };
      }>;
    };
    for (const item of result.items ?? []) {
      if (!item.id) continue;
      const thumbs = item.snippet?.thumbnails;
      const artworkUrl =
        thumbs?.high?.url ?? thumbs?.medium?.url ?? thumbs?.default?.url;
      songs.push({
        id: item.id,
        name: item.snippet?.title ?? "Unknown track",
        artistName: item.snippet?.channelTitle,
        duration: parseIsoDurationSeconds(item.contentDetails?.duration),
        trackNumber: 0,
        url: `https://www.youtube.com/watch?v=${encodeURIComponent(item.id)}`,
        artwork: artworkUrl ? { url: artworkUrl } : undefined,
      });
    }
    pageToken = result.nextPageToken;
  } while (pageToken);
  return songs;
};

const apiError = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const tokenCookie = cookieStore.get(TOKEN_COOKIE)?.value;
  const action = request.nextUrl.searchParams.get("action");

  if (action === "oauth-config") {
    const [clientId, clientSecret] = await Promise.all([
      getYoutubeOAuthClientId(),
      getYoutubeOAuthClientSecret(),
    ]);
    return NextResponse.json({ configured: Boolean(clientId && clientSecret) });
  }

  if (action === "oauth-login") {
    const [clientId, clientSecret] = await Promise.all([
      getYoutubeOAuthClientId(),
      getYoutubeOAuthClientSecret(),
    ]);
    if (!clientId || !clientSecret) {
      return apiError(
        "Official YouTube OAuth is not configured on this deployment.",
        501
      );
    }
    const state = crypto.randomUUID();
    cookieStore.set(OAUTH_STATE_COOKIE, state, cookieOptions(600));
    const redirectUri = `${request.nextUrl.origin}/ipod/api/youtube-music/callback`;
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set(
      "scope",
      "https://www.googleapis.com/auth/youtube.force-ssl"
    );
    authUrl.searchParams.set("access_type", "offline");
    authUrl.searchParams.set("prompt", "consent");
    authUrl.searchParams.set("state", state);
    return NextResponse.redirect(authUrl);
  }

  if (action === "status") {
    const tokens = readJsonCookie<StoredTokens>(tokenCookie);
    const authorized = isValidStoredTokens(tokens);
    if (tokenCookie && !authorized) cookieStore.delete(TOKEN_COOKIE);
    return NextResponse.json({ authorized });
  }

  if (action === "stream") {
    const id = request.nextUrl.searchParams.get("id");
    if (!id || !/^[\w-]{1,32}$/.test(id)) {
      return apiError("A valid video ID is required.", 400);
    }
    try {
      const iosClient = await Innertube.create({
        client_type: ClientType.IOS,
        retrieve_player: false,
      });
      const info = await iosClient.getBasicInfo(id);
      const format = info.chooseFormat({ type: "audio", quality: "best" });
      if (!format?.url) {
        return apiError("No audio stream available for this track.", 404);
      }
      const upstreamHeaders: Record<string, string> = {};
      const range = request.headers.get("range");
      if (range) {
        upstreamHeaders["Range"] = range;
      }
      const mediaRes = await fetch(format.url, {
        headers: upstreamHeaders,
      });
      if (!mediaRes.ok && mediaRes.status !== 206) {
        return apiError(
          `Upstream audio stream failed (${mediaRes.status}).`,
          502
        );
      }
      const headers = new Headers();
      headers.set(
        "Content-Type",
        mediaRes.headers.get("Content-Type") ??
          format.mime_type?.split(";")[0] ??
          "audio/mp4"
      );
      headers.set("Accept-Ranges", "bytes");
      const contentLength = mediaRes.headers.get("Content-Length");
      if (contentLength) headers.set("Content-Length", contentLength);
      const contentRange = mediaRes.headers.get("Content-Range");
      if (contentRange) headers.set("Content-Range", contentRange);
      headers.set("Cache-Control", "private, max-age=300");

      return new NextResponse(mediaRes.body, {
        status: mediaRes.status,
        headers,
      });
    } catch (error) {
      return apiError(
        error instanceof Error ? error.message : "Failed to stream audio.",
        502
      );
    }
  }

  const tokens = readJsonCookie<StoredTokens>(tokenCookie);
  if (!isValidStoredTokens(tokens) || !tokens) {
    return apiError("Connect your YouTube account to continue.", 401);
  }

  try {
    let getUpdatedTokens: (() => StoredTokens | undefined) | undefined;
    let cachedClient: Innertube | undefined;
    const getAuthClient = async () => {
      if (isDataApiTokens(tokens)) {
        throw new Error("Data API token in use");
      }
      if (!cachedClient) {
        const created = await createClient(tokens);
        cachedClient = created.innertube;
        getUpdatedTokens = created.getUpdatedTokens;
      }
      return cachedClient;
    };
    const getDataApiBearer = async (): Promise<string | undefined> => {
      if (!isDataApiTokens(tokens)) return undefined;
      const { accessToken, updatedTokens } = await getValidDataApiToken(tokens);
      if (updatedTokens) {
        getUpdatedTokens = () => updatedTokens;
      }
      return accessToken;
    };
    let data: unknown;
    switch (action) {
      case "search": {
        const query = request.nextUrl.searchParams.get("q")?.trim();
        if (!query) return apiError("A search query is required.", 400);
        if (query.length > 200)
          return apiError("Search query is too long.", 400);

        const publicClient = await createPublicMusicClient();
        const [songSearch, albumSearch, artistSearch, playlistSearch] =
          await Promise.all([
            publicClient.music.search(query, { type: "song" }),
            publicClient.music.search(query, { type: "album" }),
            publicClient.music.search(query, { type: "artist" }),
            publicClient.music.search(query, { type: "playlist" }),
          ]);
        data = {
          songs: getSongs(songSearch.songs?.contents ?? []),
          albums: (albumSearch.albums?.contents ?? [])
            .map(getAlbum)
            .filter((item): item is NonNullable<typeof item> => !!item),
          artists: (artistSearch.artists?.contents ?? [])
            .map(getArtist)
            .filter((item): item is NonNullable<typeof item> => !!item),
          playlists: (playlistSearch.playlists?.contents ?? [])
            .map(getPlaylist)
            .filter((item): item is NonNullable<typeof item> => !!item),
        };
        break;
      }
      case "liked": {
        const bearer = await getDataApiBearer();
        if (bearer) {
          data = await fetchDataApiLikedSongs(bearer);
        } else {
          const innertube = await getAuthClient();
          data = (await getTvLibraryFallback(innertube)).songs;
        }
        break;
      }
      case "upnext": {
        const id = request.nextUrl.searchParams.get("id");
        if (!id || !/^[\w-]{1,32}$/.test(id)) {
          return apiError("A valid video ID is required.", 400);
        }
        const publicClient = await createPublicMusicClient();
        const panel = await publicClient.music.getUpNext(id, true);
        data = panel.contents
          .filter(
            (item): item is YTNodes.PlaylistPanelVideo =>
              item instanceof YTNodes.PlaylistPanelVideo && item.video_id !== id
          )
          .map(
            (item) =>
              ({
                id: item.video_id,
                name: item.title.toString() || "Unknown track",
                artistName:
                  item.artists?.map((artist) => artist.name).join(", ") ||
                  item.author,
                albumName: item.album?.name,
                duration: item.duration?.seconds ?? 0,
                trackNumber: 0,
                url: `https://www.youtube.com/watch?v=${encodeURIComponent(item.video_id)}`,
                artwork: item.thumbnail.at(-1)?.url
                  ? { url: item.thumbnail.at(-1)!.url }
                  : undefined,
              }) satisfies MediaApi.Song
          );
        break;
      }
      case "discover": {
        const publicClient = await createPublicMusicClient();
        const home = await publicClient.music.getHomeFeed();
        const items: (
          | YTNodes.MusicResponsiveListItem
          | YTNodes.MusicTwoRowItem
        )[] = [];
        for (const section of home.sections ?? []) {
          if (section instanceof YTNodes.MusicCarouselShelf) {
            for (const item of section.contents) {
              if (
                item instanceof YTNodes.MusicResponsiveListItem ||
                item instanceof YTNodes.MusicTwoRowItem
              ) {
                items.push(item);
              }
            }
          }
        }
        let songs = getSongs(items);
        if (songs.length === 0) {
          const exploreCatalog = await getExploreCatalog(publicClient);
          songs = exploreCatalog.songs;
        }
        data = { songs };
        break;
      }
      case "playlists": {
        const bearer = await getDataApiBearer();
        if (bearer) {
          data = await fetchDataApiPlaylists(bearer);
          break;
        }
        const innertube = await getAuthClient();
        let playlists: MediaApi.Playlist[] = [];
        try {
          const items = await getLibraryItems(innertube);
          playlists = items
            .filter((item) => item.item_type === "playlist")
            .map(getPlaylist)
            .filter((item): item is NonNullable<typeof item> => !!item);
        } catch {
          // Try the TV endpoints below when the Music library parser fails.
        }
        // A TV OAuth library browse can succeed while returning no Music nodes.
        // Run the TV playlist/library endpoints in that case as well as on error.
        if (playlists.length === 0) {
          const fallback = await getTvLibraryFallback(innertube);
          playlists = fallback.playlists;
          if (
            fallback.songs.length > 0 &&
            !playlists.some((p) => p.id === "LL")
          ) {
            playlists.unshift({
              id: "LL",
              name: "Liked Videos",
              curatorName: "YouTube",
              url: "https://music.youtube.com/playlist?list=LM",
              songs: [],
            });
          }
        }
        data = playlists;
        break;
      }
      case "library": {
        const bearer = await getDataApiBearer();
        if (bearer) {
          const [playlists, exploreCatalog] = await Promise.all([
            fetchDataApiPlaylists(bearer).catch(() => []),
            createPublicMusicClient()
              .then((c) => getExploreCatalog(c))
              .catch(() => undefined),
          ]);
          data = {
            songs: exploreCatalog?.songs ?? [],
            albums: exploreCatalog?.albums ?? [],
            artists: exploreCatalog?.artists ?? [],
            playlists,
          };
          break;
        }
        const innertube = await getAuthClient();
        let libraryData: {
          songs: MediaApi.Song[];
          albums: MediaApi.Album[];
          artists: MediaApi.Artist[];
          playlists: MediaApi.Playlist[];
        };
        try {
          const items = await getLibraryItems(innertube);
          const responsiveItems = items.filter(
            (item): item is YTNodes.MusicResponsiveListItem =>
              item instanceof YTNodes.MusicResponsiveListItem
          );
          libraryData = {
            songs: getSongs(
              responsiveItems.filter(
                (item) =>
                  item.item_type === "song" || item.item_type === "video"
              )
            ),
            albums: items
              .filter((item) => item.item_type === "album")
              .map(getAlbum)
              .filter((item): item is NonNullable<typeof item> => !!item),
            artists: items
              .filter(
                (item) =>
                  item.item_type === "artist" ||
                  item.item_type === "library_artist"
              )
              .map(getArtist)
              .filter((item): item is NonNullable<typeof item> => !!item),
            playlists: items
              .filter((item) => item.item_type === "playlist")
              .map(getPlaylist)
              .filter((item): item is NonNullable<typeof item> => !!item),
          };
        } catch {
          libraryData = {
            songs: [],
            albums: [],
            artists: [],
            playlists: [],
          };
        }
        if (
          libraryData.songs.length === 0 &&
          libraryData.albums.length === 0 &&
          libraryData.artists.length === 0 &&
          libraryData.playlists.length === 0
        ) {
          const fallback = await getTvLibraryFallback(innertube);
          libraryData.songs = fallback.songs;
          libraryData.playlists = fallback.playlists;
          if (
            fallback.songs.length > 0 &&
            !libraryData.playlists.some((p) => p.id === "LL")
          ) {
            libraryData.playlists.unshift({
              id: "LL",
              name: "Liked Videos",
              curatorName: "YouTube",
              url: "https://music.youtube.com/playlist?list=LM",
              songs: [],
            });
          }
        }
        if (
          libraryData.albums.length === 0 ||
          libraryData.artists.length === 0 ||
          libraryData.songs.length === 0
        ) {
          const publicClient = await createPublicMusicClient();
          const exploreCatalog = await getExploreCatalog(publicClient).catch(
            () => undefined
          );
          if (exploreCatalog) {
            if (libraryData.songs.length === 0) {
              libraryData.songs = exploreCatalog.songs;
            }
            if (libraryData.albums.length === 0) {
              libraryData.albums = exploreCatalog.albums;
            }
            if (libraryData.artists.length === 0) {
              libraryData.artists = exploreCatalog.artists;
            }
          }
        }
        data = libraryData;
        break;
      }
      case "album": {
        const id = request.nextUrl.searchParams.get("id");
        if (!id || !/^[\w-]{1,128}$/.test(id)) {
          return apiError("A valid album ID is required.", 400);
        }
        const publicClient = await createPublicMusicClient();
        const album = await publicClient.music.getAlbum(id);
        const header = album.header;
        const artworkUrl =
          header && "thumbnails" in header
            ? header.thumbnails.at(-1)?.url
            : header?.thumbnail?.contents.at(-1)?.url;
        data = {
          id,
          name: header?.title?.toString() ?? "YouTube Music album",
          artistName:
            header && "author" in header ? header.author?.name : undefined,
          url:
            album.url ??
            `https://music.youtube.com/playlist?list=${encodeURIComponent(id)}`,
          artwork: artworkUrl ? { url: artworkUrl } : undefined,
          songs: getSongs(album.contents),
        } satisfies MediaApi.Album;
        break;
      }
      case "artist": {
        const id = request.nextUrl.searchParams.get("id");
        if (!id || !/^[\w-]{1,128}$/.test(id)) {
          return apiError("A valid artist ID is required.", 400);
        }
        const publicClient = await createPublicMusicClient();
        const artist = await publicClient.music.getArtist(id);
        data = artist.sections
          .flatMap((section) => [...section.contents])
          .filter(
            (
              item
            ): item is
              | YTNodes.MusicResponsiveListItem
              | YTNodes.MusicTwoRowItem =>
              item instanceof YTNodes.MusicResponsiveListItem ||
              item instanceof YTNodes.MusicTwoRowItem
          )
          .filter((item) => item.item_type === "album")
          .map(getAlbum)
          .filter((item): item is NonNullable<typeof item> => !!item);
        break;
      }
      case "playlist": {
        const id = request.nextUrl.searchParams.get("id");
        if (!id || !/^[\w-]{1,128}$/.test(id)) {
          return apiError("A valid playlist ID is required.", 400);
        }
        const bearer = await getDataApiBearer();
        if (bearer) {
          data = await fetchDataApiPlaylist(bearer, id);
          break;
        }
        try {
          const publicClient = await createPublicMusicClient();
          const playlist = await publicClient.music.getPlaylist(id);
          const songs = getSongs(
            (playlist.items ?? []).filter(
              (item): item is YTNodes.MusicResponsiveListItem =>
                item instanceof YTNodes.MusicResponsiveListItem
            )
          );
          const header = playlist.header;
          data = {
            id,
            name:
              header && "title" in header
                ? (header.title?.toString() ?? "YouTube Music playlist")
                : "YouTube Music playlist",
            curatorName: "YouTube Music",
            url: `https://music.youtube.com/playlist?list=${encodeURIComponent(id)}`,
            artwork: playlist.background?.contents.at(-1)?.url
              ? { url: playlist.background.contents.at(-1)!.url }
              : undefined,
            songs,
          } satisfies MediaApi.Playlist;
        } catch {
          const innertube = await getAuthClient();
          const playlist = await innertube.getPlaylist(id);
          const songs = extractTvSongs(playlist.videos ?? []);
          data = {
            id,
            name: playlist.info?.title ?? "YouTube Music playlist",
            curatorName: playlist.info?.author?.name ?? "YouTube Music",
            url: `https://music.youtube.com/playlist?list=${encodeURIComponent(id)}`,
            artwork: playlist.info?.thumbnails?.at(-1)?.url
              ? { url: playlist.info.thumbnails.at(-1)!.url }
              : undefined,
            songs,
          } satisfies MediaApi.Playlist;
        }
        break;
      }
      default:
        return apiError("Unknown YouTube Music action.", 400);
    }

    const response = NextResponse.json(data);
    const updatedTokens = getUpdatedTokens?.();
    if (updatedTokens) {
      response.cookies.set(
        TOKEN_COOKIE,
        JSON.stringify(updatedTokens),
        cookieOptions(TOKEN_MAX_AGE)
      );
    }
    return response;
  } catch (error) {
    console.error("[youtube-music] API request failed:", error);
    return apiError(
      error instanceof Error ? error.message : "YouTube Music request failed.",
      502
    );
  }
}

export async function POST(request: NextRequest) {
  const action = request.nextUrl.searchParams.get("action");
  const cookieStore = await cookies();

  if (action === "like" || action === "unlike") {
    const id = request.nextUrl.searchParams.get("id");
    if (!id || !/^[\w-]{1,32}$/.test(id)) {
      return apiError("A valid video ID is required.", 400);
    }
    const tokens = readJsonCookie<StoredTokens>(
      cookieStore.get(TOKEN_COOKIE)?.value
    );
    if (!isValidStoredTokens(tokens) || !tokens) {
      return apiError("Connect your YouTube account to sync liked songs.", 401);
    }

    try {
      if (isDataApiTokens(tokens)) {
        if (
          !tokens.scope
            ?.split(/\s+/)
            .some((scope) =>
              [
                "https://www.googleapis.com/auth/youtube.force-ssl",
                "https://www.googleapis.com/auth/youtube",
              ].includes(scope)
            )
        ) {
          return apiError(
            "Reconnect YouTube in Settings to grant permission to sync likes.",
            403
          );
        }
        const { accessToken, updatedTokens } =
          await getValidDataApiToken(tokens);
        const response = await fetch(
          `https://www.googleapis.com/youtube/v3/videos/rate?id=${encodeURIComponent(id)}&rating=${action === "like" ? "like" : "none"}`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        if (!response.ok) {
          return apiError(
            response.status === 403
              ? "YouTube denied the like update. Reconnect YouTube in Settings and try again."
              : `YouTube like update failed (${response.status}).`,
            response.status
          );
        }
        const result = NextResponse.json({ liked: action === "like" });
        if (updatedTokens) {
          result.cookies.set(
            TOKEN_COOKIE,
            JSON.stringify(updatedTokens),
            cookieOptions(TOKEN_MAX_AGE)
          );
        }
        return result;
      }

      const { innertube, getUpdatedTokens } = await createClient(tokens);
      const result =
        action === "like"
          ? await innertube.interact.like(id)
          : await innertube.interact.removeRating(id);
      if (!result.success) {
        return apiError("YouTube did not accept the like update.", 502);
      }
      const response = NextResponse.json({ liked: action === "like" });
      const updatedTokens = getUpdatedTokens();
      if (updatedTokens) {
        response.cookies.set(
          TOKEN_COOKIE,
          JSON.stringify(updatedTokens),
          cookieOptions(TOKEN_MAX_AGE)
        );
      }
      return response;
    } catch (error) {
      console.error("[youtube-music] Could not update liked song:", error);
      return apiError(
        error instanceof Error ? error.message : "Could not sync liked song.",
        502
      );
    }
  }

  if (action === "login") {
    try {
      const innertube = await Innertube.create({
        client_type: ClientType.TV,
        retrieve_player: false,
      });
      const client = await innertube.session.oauth.getClientID();
      innertube.session.oauth.client_id = client;
      const device = await innertube.session.oauth.getDeviceAndUserCode();

      if (
        !/^https:\/\/(www\.)?(youtube\.com|google\.com)\//.test(
          device.verification_url
        )
      ) {
        return apiError("Google returned an unexpected verification URL.", 502);
      }

      const state: DeviceState = {
        client,
        device_code: device.device_code,
        interval: device.interval,
        expires_at: Date.now() + device.expires_in * 1000,
      };
      cookieStore.set(
        DEVICE_COOKIE,
        JSON.stringify(state),
        cookieOptions(device.expires_in)
      );

      return NextResponse.json({
        userCode: device.user_code,
        verificationUrl: device.verification_url,
        interval: device.interval,
        expiresIn: device.expires_in,
      });
    } catch (error) {
      console.error(
        "[youtube-music] Could not start Google device authorization:",
        error
      );
      return apiError(
        "Could not start Google authorization. Check the deployment and try again.",
        502
      );
    }
  }

  if (action === "poll") {
    const state = readJsonCookie<DeviceState>(
      cookieStore.get(DEVICE_COOKIE)?.value
    );
    if (!state || state.expires_at <= Date.now()) {
      cookieStore.delete(DEVICE_COOKIE);
      return apiError(
        "The Google verification code expired. Start again.",
        410
      );
    }

    const response = await fetch("https://www.youtube.com/o/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: state.client.client_id,
        client_secret: state.client.client_secret,
        code: state.device_code,
        grant_type: "http://oauth.net/grant_type/device/1.0",
      }),
    });

    const result = (await response.json().catch(() => undefined)) as
      | {
          access_token?: string;
          refresh_token?: string;
          expires_in?: number;
          scope?: string;
          token_type?: string;
          error?: string;
        }
      | undefined;

    if (
      result?.error === "authorization_pending" ||
      result?.error === "slow_down"
    ) {
      if (result.error === "slow_down") {
        state.interval += 5;
        cookieStore.set(
          DEVICE_COOKIE,
          JSON.stringify(state),
          cookieOptions(Math.ceil((state.expires_at - Date.now()) / 1000))
        );
      }
      return NextResponse.json(
        { pending: true },
        { status: 202, headers: { "Retry-After": String(state.interval) } }
      );
    }
    if (result?.error) {
      cookieStore.delete(DEVICE_COOKIE);
      return apiError("Google authorization was denied or expired.", 401);
    }
    if (
      !response.ok ||
      !result?.access_token ||
      !result.refresh_token ||
      !result.expires_in
    ) {
      cookieStore.delete(DEVICE_COOKIE);
      console.error(
        "[youtube-music] OAuth token exchange failed:",
        response.status
      );
      return apiError("Google authorization could not be completed.", 502);
    }

    const tokens: OAuth2Tokens = {
      access_token: result.access_token,
      refresh_token: result.refresh_token,
      expires_in: result.expires_in,
      expiry_date: new Date(
        Date.now() + result.expires_in * 1000
      ).toISOString(),
      scope: result.scope,
      token_type: result.token_type,
      client: state.client,
    };
    await writeTokens(tokens);
    return NextResponse.json({ authorized: true });
  }

  if (action === "logout") {
    const tokens = readJsonCookie<StoredTokens>(
      cookieStore.get(TOKEN_COOKIE)?.value
    );
    cookieStore.delete(TOKEN_COOKIE);
    cookieStore.delete(DEVICE_COOKIE);
    cookieStore.delete(OAUTH_STATE_COOKIE);

    if (tokens?.access_token) {
      const revokeUrl = isDataApiTokens(tokens)
        ? "https://oauth2.googleapis.com/revoke"
        : "https://www.youtube.com/o/oauth2/revoke";
      try {
        const response = await fetch(revokeUrl, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ token: tokens.access_token }),
        });
        if (!response.ok) {
          console.error(
            "[youtube-music] OAuth revocation rejected:",
            response.status
          );
          return apiError(
            "Signed out locally, but Google rejected token revocation. Revoke iPod from your Google Account permissions.",
            502
          );
        }
      } catch (error) {
        console.error(
          "[youtube-music] OAuth revocation request failed:",
          error
        );
        return apiError(
          "Signed out locally, but Google could not be asked to revoke the token. Revoke iPod from your Google Account permissions.",
          502
        );
      }
    }
    return NextResponse.json({ signedOut: true });
  }

  return apiError("Unknown YouTube Music action.", 400);
}
