import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { defineView } from "@/components/views/defineView";
import { SelectableListOption } from "@/components/SelectableList";
import SelectableListView from "@/components/SelectableListView";
import { SplitScreenPreview } from "@/components/previews";
import AuthPrompt from "@/components/AuthPrompt";
import { useAudioPlayer, useSettings, useViewContext } from "@/hooks";
import { fetchYoutubeMusic } from "@/hooks/youtubeMusic/useYoutubeMusic";
import { useMediaOptions } from "@/hooks/utils/useMediaOptions";
import * as Utils from "@/utils";

const DiscoverViewComponent = () => {
  const { isYoutubeAuthorized, service } = useSettings();
  const { play } = useAudioPlayer();
  const { showPopup, showView } = useViewContext();
  const { getSongOptions } = useMediaOptions();
  const { data, isLoading, error } = useQuery({
    queryKey: ["youtube-music", "discover"],
    queryFn: () => fetchYoutubeMusic<{ songs: MediaApi.Song[] }>("discover"),
    enabled: isYoutubeAuthorized && service === "youtube",
    staleTime: 2 * 60 * 1000,
  });

  const options = useMemo((): SelectableListOption[] => {
    const songs = data?.songs ?? [];
    if (!songs.length) return [];

    return [
      {
        type: "action",
        label: "Shuffle your mix",
        sublabel: "Play a random track from your personalized feed",
        onSelect: () => {
          const startPosition = Math.floor(Math.random() * songs.length);
          void play({ songs, startPosition })
            .then(() => showView("nowPlaying"))
            .catch((error: unknown) =>
              showPopup({
                title: "Unable to start playback",
                description:
                  error instanceof Error
                    ? error.message
                    : "YouTube Music playback could not be started.",
              })
            );
        },
      },
      ...songs.map((song, index) => ({
        type: "song" as const,
        label: song.name,
        sublabel: song.artistName ?? "YouTube Music",
        imageUrl: Utils.getArtwork(50, song.artwork?.url),
        queueOptions: { songs, startPosition: index },
        showNowPlayingView: true,
        longPressOptions: getSongOptions(song, { songs, startPosition: index }),
      })),
    ];
  }, [data?.songs, getSongOptions, play, showPopup, showView]);

  const emptyContent =
    !isYoutubeAuthorized || service !== "youtube" ? (
      <AuthPrompt message="Connect and select YouTube Music to see your personal mix" />
    ) : error ? (
      <AuthPrompt
        message={
          error instanceof Error ? error.message : "Could not load your mix"
        }
      />
    ) : undefined;

  return (
    <SelectableListView
      viewId="discover"
      options={options}
      loading={isYoutubeAuthorized && service === "youtube" && isLoading}
      emptyMessage="No recommendations available"
      emptyContent={emptyContent}
    />
  );
};

export const DiscoverView = Object.assign(DiscoverViewComponent, {
  viewConfig: defineView({
    component: DiscoverViewComponent,
    type: "full",
    title: "Discover",
    preview: SplitScreenPreview.Music,
  }),
});
