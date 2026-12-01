import { useCallback, useEffect, useState } from "react";

const LIKED_SONGS_KEY = "ipodLikedSongs";
const LIKED_SONGS_EVENT = "ipod-liked-songs-changed";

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

export const useLikedSongs = () => {
  const [likedSongs, setLikedSongs] = useState<MediaApi.Song[]>([]);

  useEffect(() => {
    setLikedSongs(readLikedSongs());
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
