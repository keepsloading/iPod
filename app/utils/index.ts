import { SelectableListOption } from "@/components/SelectableList";
import { DEFAULT_ARTWORK_URL } from "@/utils/constants/api";

/** Accepts a url with '{w}' and '{h}' and replaces them with the specified size */
export const getArtwork = (size: number | string, url?: string) => {
  if (!url) {
    return DEFAULT_ARTWORK_URL;
  }

  const urlWithSize = url.replace("{w}", `${size}`).replace("{h}", `${size}`);
  return urlWithSize;
};

export const setDocumentSongTitle = (song?: AppleMusicApi.Song) => {
  document.title = song
    ? `${song.attributes?.name ?? "Music"} – iPod`
    : "iPod";
};

/** Returns a list of playback options to display in a popup for an album, song, or playlist. */
export const getMediaOptions = (
  type: "album" | "song" | "playlist",
  id: string
): SelectableListOption[] | undefined => {
  const music =
    typeof window !== "undefined" ? window.MusicKit?.getInstance() : undefined;
  if (!music) {
    return undefined;
  }

  return [
    {
      type: "action",
      label: "Play Next",
      onSelect: () =>
        music.playNext({
          [type]: id,
        }),
    },
    {
      type: "action",
      label: "Play Later",
      onSelect: () =>
        music.playLater({
          [type]: id,
        }),
    },
  ];
};

export const formatPlaybackTime = (seconds: number) => {
  const totalSeconds = Math.floor(Math.max(0, Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const mm = minutes.toString().padStart(2, "0");
  const ss = secs.toString().padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
};


/**
 * Extracts the song ID from queue options.
 * Handles various queue option formats (song, songs array, album, playlist).
 */
export const getSongIdFromQueueOptions = (
  queueOptions: MediaApi.QueueOptions,
  startPosition = 0
): string | undefined => {
  return (
    queueOptions.song?.id ??
    queueOptions.songs?.[startPosition]?.id ??
    queueOptions.album?.songs[startPosition]?.id ??
    queueOptions.playlist?.songs[startPosition]?.id
  );
};
