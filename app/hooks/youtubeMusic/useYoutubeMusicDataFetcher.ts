import { useCallback } from "react";

import { fetchYoutubeMusic } from "./useYoutubeMusic";

const useYoutubeMusicDataFetcher = () => {
  const fetchAlbums = useCallback(
    async ({ pageParam }: MediaApi.PaginationParams) => {
      const { albums } = await fetchYoutubeMusic<{
        albums: MediaApi.Album[];
      }>("library");
      return {
        data: pageParam === 0 ? albums : [],
      };
    },
    []
  );

  const fetchAlbum = useCallback(
    async (id: string) => fetchYoutubeMusic<MediaApi.Album>("album", { id }),
    []
  );

  const fetchArtists = useCallback(
    async ({ pageParam }: MediaApi.PaginationParams) => {
      const { artists } = await fetchYoutubeMusic<{
        artists: MediaApi.Artist[];
      }>("library");
      return {
        data: pageParam === 0 ? artists : [],
      };
    },
    []
  );

  const fetchArtistAlbums = useCallback(
    async (id: string) => fetchYoutubeMusic<MediaApi.Album[]>("artist", { id }),
    []
  );

  const fetchPlaylists = useCallback(
    async ({ pageParam }: MediaApi.PaginationParams) => {
      const playlists =
        await fetchYoutubeMusic<MediaApi.Playlist[]>("playlists");
      return {
        data: pageParam === 0 ? playlists : [],
      };
    },
    []
  );

  const fetchPlaylist = useCallback(
    async (id: string) =>
      fetchYoutubeMusic<MediaApi.Playlist>("playlist", { id }),
    []
  );

  const fetchSearchResults = useCallback(
    async (query: string) =>
      fetchYoutubeMusic<MediaApi.SearchResults>("search", { q: query }),
    []
  );

  return {
    fetchAlbums,
    fetchAlbum,
    fetchArtists,
    fetchArtistAlbums,
    fetchPlaylists,
    fetchPlaylist,
    fetchSearchResults,
  };
};

export default useYoutubeMusicDataFetcher;
