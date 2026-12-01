import { useCallback, useEffect, useState } from "react";
import { API_URL } from "@/utils/constants/api";

const LIKED_SONGS_KEY = "ipodLikedSongs";
const LIKED_SONGS_EVENT = "ipod-liked-songs-changed";

let remoteSyncPromise: Promise<void> | null = null;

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

const writeLikedSongs = (songs: MediaApi.Song[]) => {
  if (typeof window === "undefined") return;
  localStorage.setItem(LIKED_SONGS_KEY, JSON.stringify(songs));
  window.dispatchEvent(new CustomEvent(LIKED_SONGS_EVENT));
};

const syncRemoteLikedSongs = () => {
  if (typeof window === "undefined") return;
  if (!remoteSyncPromise) {
    remoteSyncPromise = fetch(`${API_URL}/youtube-music?action=playlist&id=LL`, {
      credentials: "same-origin",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((playlist: MediaApi.Playlist | null) => {
        const remoteSongs = Array.isArray(playlist?.songs) ? playlist.songs : [];
        if (!remoteSongs.length) return;
        const localSongs = readLikedSongs();
        const merged = new Map<string, MediaApi.Song>();
        for (const song of localSongs) {
          if (song?.id) merged.set(song.id, song);
        }
        for (const song of remoteSongs) {
          if (song?.id && !merged.has(song.id)) {
            merged.set(song.id, song);
          }
        }
        writeLikedSongs(Array.from(merged.values()));
      })
      .catch(() => {
        // Ignore if not signed in or offline
      });
  }
};

export const useLikedSongs = () => {
  const [likedSongs, setLikedSongs] = useState<MediaApi.Song[]>([]);

  useEffect(() => {
    setLikedSongs(readLikedSongs());
    syncRemoteLikedSongs();
    const sync = () => setLikedSongs(readLikedSongs());
    window.addEventListener(LIKED_SONGS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LIKED_SONGS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const isLiked = useCallback(
    (songId?: string) => !!songId && likedSongs.some((s) => s.id === songId),
    [likedSongs]
  );

  const toggleLike = useCallback((song: MediaApi.Song) => {
    const current = readLikedSongs();
    const exists = current.some((s) => s.id === song.id);
    const next = exists
      ? current.filter((s) => s.id !== song.id)
      : [song, ...current];
    writeLikedSongs(next);
    setLikedSongs(next);
    return !exists;
  }, []);

  return {
    likedSongs,
    isLiked,
    toggleLike,
  };
};
