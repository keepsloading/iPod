import { useMemo } from "react";

import { SelectableListOption } from "@/components/SelectableList";
import SelectableListView from "@/components/SelectableListView";
import { SplitScreenPreview } from "@/components/previews";
import { defineView } from "@/components/views/defineView";
import { useFetchAlbum } from "@/hooks/utils/useDataFetcher";
import { useMediaOptions } from "@/hooks/utils/useMediaOptions";

interface Props {
  id: string;
  /** Get album from the user's library if true (otherwise search Apple Music). */
  inLibrary?: boolean;
}

const AlbumViewComponent = ({ id, inLibrary = false }: Props) => {
  const { getSongOptions } = useMediaOptions();
  const { data: album, isLoading } = useFetchAlbum({
    id,
    inLibrary,
  });

  const options: SelectableListOption[] = useMemo(
    () =>
      album?.songs.map((song, index) => ({
        type: "song",
        label: song.name,
        queueOptions: {
          album,
          startPosition: index,
        },
        showNowPlayingView: true,
        longPressOptions: getSongOptions(song, {
          album,
          startPosition: index,
        }),
      })) ?? [],
    [album, getSongOptions]
  );

  return (
    <SelectableListView
      viewId="album"
      options={options}
      loading={isLoading}
      emptyMessage="No saved songs"
    />
  );
};

export const AlbumView = Object.assign(AlbumViewComponent, {
  viewConfig: defineView({
    component: AlbumViewComponent,
    type: "full",
    title: "Album",
    preview: SplitScreenPreview.Music,
  }),
});
