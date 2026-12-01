import { useCallback } from "react";

import NowPlaying from "@/components/NowPlaying";
import { SelectableListOption } from "@/components/SelectableList";
import { SplitScreenPreview } from "@/components/previews";
import { defineView } from "@/components/views/defineView";
import {
  useAudioPlayer,
  useEventListener,
  useMenuHideView,
  useViewContext,
} from "@/hooks";
import { useLikedSongs } from "@/hooks/utils/useLikedSongs";
import { IpodEvent } from "@/utils/events";

const NowPlayingViewComponent = () => {
  useMenuHideView("nowPlaying");
  const { hideView, showActionSheet, viewStack } = useViewContext();
  const {
    nowPlayingItem,
    playbackInfo,
    queue,
    queuePosition,
    shuffleMode,
    repeatMode,
    togglePlayPause,
    skipNext,
    skipPrevious,
    jumpToQueueIndex,
    clearQueue,
    setShuffleMode,
    setRepeatMode,
  } = useAudioPlayer();
  const { isLiked, toggleLike } = useLikedSongs();

  const isActive = viewStack[viewStack.length - 1]?.id === "nowPlaying";

  const handleNowPlayingMenu = useCallback(() => {
    if (!isActive || !nowPlayingItem) return;

    const liked = isLiked(nowPlayingItem.id);
    const currentSong: MediaApi.Song = {
      id: nowPlayingItem.id,
      name: nowPlayingItem.name,
      artistName: nowPlayingItem.artistName,
      albumName: nowPlayingItem.albumName,
      duration: nowPlayingItem.duration,
      trackNumber: nowPlayingItem.trackNumber,
      url:
        nowPlayingItem.url ||
        `https://www.youtube.com/watch?v=${encodeURIComponent(nowPlayingItem.id)}`,
      artwork: nowPlayingItem.artwork,
    };

    const queueOptions: SelectableListOption[] = [
      ...queue.map((song, idx) => ({
        type: "action" as const,
        label: `${idx === queuePosition ? "• " : ""}${song.name}`,
        sublabel: song.artistName ?? "YouTube Music",
        isSelected: idx === queuePosition,
        onSelect: () => void jumpToQueueIndex(idx),
      })),
      ...(queue.length > 1
        ? [
            {
              type: "action" as const,
              label: "Clear Upcoming",
              onSelect: () => clearQueue(),
            },
          ]
        : []),
    ];

    const options: SelectableListOption[] = [
      {
        type: "action",
        label: playbackInfo.isPlaying ? "Pause" : "Play",
        onSelect: () => void togglePlayPause(),
      },
      {
        type: "action",
        label: "Next Track",
        onSelect: () => void skipNext(),
      },
      {
        type: "action",
        label: "Previous Track",
        onSelect: () => void skipPrevious(),
      },
      {
        type: "action",
        label: liked ? "Remove from Liked" : "Like Song",
        onSelect: () => toggleLike(currentSong),
      },
      ...(queue.length > 0
        ? [
            {
              type: "actionSheet" as const,
              label: `Up Next (${queue.length})`,
              listOptions: queueOptions,
            },
          ]
        : []),
      {
        type: "actionSheet",
        label: `Shuffle (${shuffleMode})`,
        listOptions: [
          {
            type: "action",
            label: `Off${shuffleMode === "off" ? " (Current)" : ""}`,
            isSelected: shuffleMode === "off",
            onSelect: () => void setShuffleMode("off"),
          },
          {
            type: "action",
            label: `Songs${shuffleMode === "songs" ? " (Current)" : ""}`,
            isSelected: shuffleMode === "songs",
            onSelect: () => void setShuffleMode("songs"),
          },
          {
            type: "action",
            label: `Albums${shuffleMode === "albums" ? " (Current)" : ""}`,
            isSelected: shuffleMode === "albums",
            onSelect: () => void setShuffleMode("albums"),
          },
        ],
      },
      {
        type: "actionSheet",
        label: `Repeat (${repeatMode})`,
        listOptions: [
          {
            type: "action",
            label: `Off${repeatMode === "off" ? " (Current)" : ""}`,
            isSelected: repeatMode === "off",
            onSelect: () => void setRepeatMode("off"),
          },
          {
            type: "action",
            label: `One${repeatMode === "one" ? " (Current)" : ""}`,
            isSelected: repeatMode === "one",
            onSelect: () => void setRepeatMode("one"),
          },
          {
            type: "action",
            label: `All${repeatMode === "all" ? " (Current)" : ""}`,
            isSelected: repeatMode === "all",
            onSelect: () => void setRepeatMode("all"),
          },
        ],
      },
      {
        type: "link",
        label: "Open in YouTube",
        url:
          nowPlayingItem.url ||
          `https://www.youtube.com/watch?v=${encodeURIComponent(nowPlayingItem.id)}`,
      },
    ];

    showActionSheet({
      headerTitle: nowPlayingItem.name,
      listOptions: options,
    });
  }, [
    clearQueue,
    isActive,
    isLiked,
    jumpToQueueIndex,
    nowPlayingItem,
    playbackInfo.isPlaying,
    queue,
    queuePosition,
    repeatMode,
    setRepeatMode,
    setShuffleMode,
    showActionSheet,
    shuffleMode,
    skipNext,
    skipPrevious,
    toggleLike,
    togglePlayPause,
  ]);

  useEventListener<IpodEvent>("centerlongclick", handleNowPlayingMenu);

  return <NowPlaying onHide={hideView} />;
};

export const NowPlayingView = Object.assign(NowPlayingViewComponent, {
  viewConfig: defineView({
    component: NowPlayingViewComponent,
    type: "full",
    title: "Now Playing",
    preview: SplitScreenPreview.Music,
  }),
});
