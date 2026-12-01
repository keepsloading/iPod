import { useMemo } from "react";

import { SelectableListOption } from "@/components/SelectableList";
import SelectableListView from "@/components/SelectableListView";
import { SplitScreenPreview } from "@/components/previews";
import { defineView } from "@/components/views/defineView";
import { useMediaOptions } from "@/hooks/utils/useMediaOptions";
import * as Utils from "@/utils";

interface Props {
  songs: MediaApi.Song[];
}

const SongsViewComponent = ({ songs }: Props) => {
  const { getSongOptions } = useMediaOptions();
  const options: SelectableListOption[] = useMemo(
    () =>
      songs.map((song, index) => ({
        type: "song",
        label: song.name,
        sublabel: [song.artistName, song.albumName].filter(Boolean).join(" • ") || "YouTube Music",
        queueOptions: {
          songs,
          startPosition: index,
        },
        imageUrl: Utils.getArtwork(50, song.artwork?.url),
        showNowPlayingView: true,
        longPressOptions: getSongOptions(song, { songs, startPosition: index }),
      })) ?? [],
    [getSongOptions, songs]
  );

  return (
    <SelectableListView
      viewId="songs"
      options={options}
      emptyMessage="No songs to show"
    />
  );
};

export const SongsView = Object.assign(SongsViewComponent, {
  viewConfig: defineView({
    component: SongsViewComponent,
    type: "full",
    title: "Songs",
    preview: SplitScreenPreview.Music,
  }),
});
