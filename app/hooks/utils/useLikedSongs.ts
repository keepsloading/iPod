import { useCallback, useEffect, useState } from "react";
import { API_URL } from "@/utils/constants/api";
import { useSettings } from "./useSettings";
import { useViewContext } from "@/hooks/navigation/useViewContext";

const LIKED_SONGS_KEY = "ipodLikedSongs";
const LIKED_SONGS_EVENT = "ipod-liked-songs-changed";
const YOUTUBE_LIKES_MIGRATED_KEY = "ipodYoutubeLikesMigrated";

let localChangeVersion = 0;
let remoteSyncPromise: Promise<MediaApi.Song[]> | null = null;
let firstSyncPromise: Promise<MediaApi.Song[]> | null = null;
let pendingLikeMutations = 0;

const readLikedSongs = (): MediaApi.Song[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LIKED_SONGS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as MediaApi.Song[]) : [];
  } catch {
    return [];
  }
};

const writeLikedSongs = (songs: MediaApi.Song[], localChange = true) => {
  if (typeof window === "undefined") return;
  if (localChange) localChangeVersion += 1;
  localStorage.setItem(LIKED_SONGS_KEY, JSON.stringify(songs));
  window.dispatchEvent(new CustomEvent(LIKED_SONGS_EVENT));
};

const fetchRemoteLikedSongs = () => {
  if (!remoteSyncPromise) {
    remoteSyncPromise = fetch(`${API_URL}/youtube-music?action=liked`, {
      credentials: "same-origin",
    })
      .then(async (response) => {
        if (!response.ok) {
          const body = await response.json().catch(() => undefined);
          throw new Error(
            typeof body?.error === "string"
              ? body.error
              : "Could not load YouTube Music likes."
          );
        }
        const songs = (await response.json()) as MediaApi.Song[];
        return Array.isArray(songs) ? songs : [];
      })
      .finally(() => {
        remoteSyncPromise = null;
      });
  }
  return remoteSyncPromise;
};

const sendLikeToYouTube = async (songId: string, liked: boolean) => {
  const action = liked ? "like" : "unlike";
  const response = await fetch(
    `${API_URL}/youtube-music?action=${action}&id=${encodeURIComponent(songId)}`,
    { method: "POST", credentials: "same-origin" }
  );
  if (!response.ok) {
    const body = await response.json().catch(() => undefined);
    throw new Error(
      typeof body?.error === "string"
        ? body.error
        : "YouTube Music did not accept the like update."
    );
  }
};

const fetchRemoteAndMigrateLocalLikes = () => {
  if (!firstSyncPromise) {
    firstSyncPromise = (async () => {
      const remoteSongs = await fetchRemoteLikedSongs();
      if (
        localStorage.getItem(YOUTUBE_LIKES_MIGRATED_KEY) === "1" ||
        pendingLikeMutations > 0
      ) {
        return remoteSongs;
      }

      const remoteIds = new Set(remoteSongs.map((song) => song.id));
      const legacySongs = readLikedSongs().filter(
        (song) => song?.id && !remoteIds.has(song.id)
      );
      for (const song of legacySongs) {
        await sendLikeToYouTube(song.id, true);
      }
      localStorage.setItem(YOUTUBE_LIKES_MIGRATED_KEY, "1");

      if (legacySongs.length) {
        remoteSyncPromise = null;
        return fetchRemoteLikedSongs();
      }
      return remoteSongs;
    })().finally(() => {
      firstSyncPromise = null;
    });
  }
  return firstSyncPromise;
};

export const useLikedSongs = () => {
  const [likedSongs, setLikedSongs] = useState<MediaApi.Song[]>([]);
  const { isYoutubeAuthorized } = useSettings();
  const { showPopup } = useViewContext();

  const syncFromYouTube = useCallback(async () => {
    if (!isYoutubeAuthorized) return;
    const versionAtRequest = localChangeVersion;
    try {
      const remoteSongs = await fetchRemoteAndMigrateLocalLikes();
      // Preserve a local tap made while the initial library request was in flight.
      if (versionAtRequest === localChangeVersion) {
        const uniqueSongs = Array.from(
          new Map(
            remoteSongs
              .filter((song) => song?.id)
              .map((song) => [song.id, song])
          ).values()
        );
        writeLikedSongs(uniqueSongs, false);
      }
    } catch (error) {
      console.error("[youtube-music] Could not sync liked songs:", error);
    }
  }, [isYoutubeAuthorized]);

  useEffect(() => {
    setLikedSongs(readLikedSongs());
    const sync = () => setLikedSongs(readLikedSongs());
    window.addEventListener(LIKED_SONGS_EVENT, sync);
    window.addEventListener("storage", sync);
    void syncFromYouTube();

    const refresh = () => {
      if (document.visibilityState === "visible") void syncFromYouTube();
    };
    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener(LIKED_SONGS_EVENT, sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(interval);
    };
  }, [syncFromYouTube]);

  const isLiked = useCallback(
    (songId?: string) =>
      !!songId && likedSongs.some((song) => song.id === songId),
    [likedSongs]
  );

  const toggleLike = useCallback(
    async (song: MediaApi.Song) => {
      const current = readLikedSongs();
      const exists = current.some((item) => item.id === song.id);
      const next = exists
        ? current.filter((item) => item.id !== song.id)
        : [song, ...current];
      writeLikedSongs(next);
      setLikedSongs(next);

      if (!isYoutubeAuthorized) return !exists;

      pendingLikeMutations += 1;
      try {
        await sendLikeToYouTube(song.id, !exists);
        pendingLikeMutations -= 1;
        const pendingFirstSync = firstSyncPromise;
        if (pendingFirstSync) await pendingFirstSync.catch(() => []);
        firstSyncPromise = null;
        const pendingSync = remoteSyncPromise;
        if (pendingSync) await pendingSync.catch(() => []);
        remoteSyncPromise = null;
        await syncFromYouTube();
        return !exists;
      } catch (error) {
        pendingLikeMutations = Math.max(0, pendingLikeMutations - 1);
        writeLikedSongs(current);
        setLikedSongs(current);
        showPopup({
          title: "Like did not sync",
          description:
            error instanceof Error
              ? error.message
              : "YouTube Music could not update this like.",
        });
        return exists;
      }
    },
    [isYoutubeAuthorized, showPopup, syncFromYouTube]
  );

  return {
    likedSongs,
    isLiked,
    toggleLike,
  };
};
