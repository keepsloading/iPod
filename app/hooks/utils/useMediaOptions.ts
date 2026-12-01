import { useCallback } from "react";

import { SelectableListOption } from "@/components/SelectableList";
import { useAudioPlayer, useViewContext } from "@/hooks";
import { useLikedSongs } from "./useLikedSongs";

export const useMediaOptions = () => {
  const { play, playNext, addToQueue } = useAudioPlayer();
  const { showView } = useViewContext();
  const { isLiked, toggleLike } = useLikedSongs();

  const getSongOptions = useCallback(
    (
      song: MediaApi.Song,
      playQueueOptions?: MediaApi.QueueOptions
    ): SelectableListOption[] => {
      const liked = isLiked(song.id);
      return [
        {
          type: "action",
          label: "Play Now",
          onSelect: () => {
            void play(playQueueOptions ?? { song }).then(() =>
              showView("nowPlaying")
            );
          },
        },
        {
          type: "action",
          label: "Play Next",
          onSelect: () => void playNext({ song }),
        },
        {
          type: "action",
          label: "Add to Queue",
          onSelect: () => void addToQueue({ song }),
        },
        {
          type: "action",
          label: liked ? "Remove from Liked" : "Like Song",
          onSelect: () => toggleLike(song),
        },
        {
          type: "link",
          label: "Open in YouTube",
          url:
            song.url ||
            `https://www.youtube.com/watch?v=${encodeURIComponent(song.id)}`,
        },
      ];
    },
    [addToQueue, isLiked, play, playNext, showView, toggleLike]
  );

  return { getSongOptions };
};
