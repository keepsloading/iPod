import MusicPreview from "./MusicPreview";
import NowPlayingPreview from "./NowPlayingPreview";
import ServicePreview from "./ServicePreview";
import SettingsPreview from "./SettingsPreview";
import ThemePreview from "./ThemePreview";

export enum SplitScreenPreview {
  Music = "music",
  Settings = "settings",
  NowPlaying = "nowPlaying",
  Service = "service",
  Theme = "theme",
}

export const Previews = {
  [SplitScreenPreview.Music]: () => <MusicPreview />,
  [SplitScreenPreview.Settings]: () => <SettingsPreview />,
  [SplitScreenPreview.NowPlaying]: () => <NowPlayingPreview />,
  [SplitScreenPreview.Service]: () => <ServicePreview />,
  [SplitScreenPreview.Theme]: () => <ThemePreview />,
};
