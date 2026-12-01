import { useCallback, useMemo } from "react";

import AuthPrompt from "@/components/AuthPrompt";
import { SelectableListOption } from "@/components/SelectableList";
import SelectableListView from "@/components/SelectableListView";
import { SplitScreenPreview } from "@/components/previews";
import { defineView } from "@/components/views/defineView";
import { useSettings } from "@/hooks";
import * as Utils from "@/utils";
import { useFetchAlbums } from "@/hooks/utils/useDataFetcher";

interface Props {
  albums?: MediaApi.Album[];
  inLibrary?: boolean;
}

const AlbumsViewComponent = ({ albums, inLibrary = true }: Props) => {
  const { isAuthorized, isOffline } = useSettings();

  const {
    data: fetchedAlbums,
    fetchNextPage,
    isFetchingNextPage,
    isLoading,
  } = useFetchAlbums({
    lazy: !!albums,
  });

  const options: SelectableListOption[] = useMemo(() => {
    const data =
      albums ?? fetchedAlbums?.pages.flatMap((page) => page?.data ?? []);

    return (
      data?.map((album) => ({
        type: "view",
        headerTitle: album.name,
        label: album.name,
        subLabel: album.artistName,
        image: { url: Utils.getArtwork(300, album.artwork?.url) ?? "" },
        viewId: "album",
        props: { id: album.id ?? "", inLibrary },
      })) ?? []
    );
  }, [albums, fetchedAlbums, inLibrary]);

  const handleNearEndOfList = useCallback(() => {
    if (!isFetchingNextPage) {
      fetchNextPage();
    }
  }, [fetchNextPage, isFetchingNextPage]);

  return (
    <SelectableListView
      viewId="albums"
      options={!isAuthorized || isOffline ? [] : options}
      loading={isAuthorized && !isOffline && isLoading}
      loadingNextItems={isFetchingNextPage}
      onNearEndOfList={handleNearEndOfList}
      emptyMessage="No albums"
      emptyContent={
        !isAuthorized || isOffline ? <AuthPrompt /> : undefined
      }
    />
  );
};

export const AlbumsView = Object.assign(AlbumsViewComponent, {
  viewConfig: defineView({
    component: AlbumsViewComponent,
    type: "full",
    title: "Albums",
    preview: SplitScreenPreview.Music,
  }),
});
