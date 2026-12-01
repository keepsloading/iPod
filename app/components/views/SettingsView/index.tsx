import { useCallback, useEffect, useMemo, useState } from "react";

import { defineView } from "@/components/views/defineView";
import { getConditionalOption } from "@/components/SelectableList";
import { SelectableListOption } from "@/components/SelectableList";
import SelectableListView from "@/components/SelectableListView";
import { SplitScreenPreview } from "@/components/previews";
import {
  useAudioPlayer,
  useSettings,
  useSignInOptions,
  useYoutubeMusic,
  useViewContext,
} from "@/hooks";

const THEMES = ["silver", "black", "u2"] as const;

const formatCurrentLabel = (label: string, isCurrent: boolean) =>
  `${label}${isCurrent ? " (Current)" : ""}`;

const getThemeLabel = (theme: (typeof THEMES)[number]) => {
  if (theme === "u2") return "U2 Edition";
  return theme.charAt(0).toUpperCase() + theme.slice(1);
};

const _SettingsView = () => {
  const {
    isAuthorized,
    isYoutubeAuthorized,
    isOffline,
    deviceTheme,
    setDeviceTheme,
    shuffleMode,
    repeatMode,
    hapticsEnabled,
    setHapticsEnabled,
    clickSoundEnabled,
    setClickSoundEnabled,
  } = useSettings();
  const { setShuffleMode, setRepeatMode, reset } = useAudioPlayer();
  const { signOut: signOutYoutube } = useYoutubeMusic();
  const signInOptions = useSignInOptions();
  const { showPopup } = useViewContext();
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const setFullscreen = useCallback(async (enabled: boolean) => {
    if (typeof document === "undefined") return;
    try {
      if (enabled && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else if (!enabled && document.fullscreenElement) {
        await document.exitFullscreen?.();
      }
    } catch {
      // Browser may block fullscreen if not triggered by a direct gesture
    }
  }, []);

  const handleSignOutYoutube = useCallback(async () => {
    reset();
    await signOutYoutube();
    showPopup({
      title: "Signed Out",
      description: "You have been signed out of YouTube Music.",
    });
  }, [reset, showPopup, signOutYoutube]);

  const themeOptions: SelectableListOption[] = useMemo(
    () =>
      THEMES.map((theme) => ({
        type: "action",
        isSelected: deviceTheme === theme,
        label: formatCurrentLabel(getThemeLabel(theme), deviceTheme === theme),
        onSelect: () => setDeviceTheme(theme),
      })),
    [deviceTheme, setDeviceTheme]
  );

  const options: SelectableListOption[] = useMemo(
    () => [
      {
        type: "view",
        label: "About",
        viewId: "about",
        preview: SplitScreenPreview.Settings,
      },
      /** Add shuffle mode options */
      ...getConditionalOption(isAuthorized, {
        type: "actionSheet",
        label: "Shuffle",
        listOptions: [
          {
            type: "action",
            isSelected: shuffleMode === "off",
            label: `Off ${shuffleMode === "off" ? "(Current)" : ""}`,
            onSelect: () => setShuffleMode("off"),
          },
          {
            type: "action",
            isSelected: shuffleMode === "songs",
            label: `Songs ${shuffleMode === "songs" ? "(Current)" : ""}`,
            onSelect: () => setShuffleMode("songs"),
          },
          {
            type: "action",
            isSelected: shuffleMode === "albums",
            label: `Albums ${shuffleMode === "albums" ? "(Current)" : ""}`,
            onSelect: () => setShuffleMode("albums"),
          },
        ],
        preview: SplitScreenPreview.Settings,
      }),
      /** Add repeat mode options */
      ...getConditionalOption(isAuthorized, {
        type: "actionSheet",
        label: "Repeat",
        listOptions: [
          {
            type: "action",
            isSelected: repeatMode === "off",
            label: `Off ${repeatMode === "off" ? "(Current)" : ""}`,
            onSelect: () => setRepeatMode("off"),
          },
          {
            type: "action",
            isSelected: repeatMode === "one",
            label: `One ${repeatMode === "one" ? "(Current)" : ""}`,
            onSelect: () => setRepeatMode("one"),
          },
          {
            type: "action",
            isSelected: repeatMode === "all",
            label: `All ${repeatMode === "all" ? "(Current)" : ""}`,
            onSelect: () => setRepeatMode("all"),
          },
        ],
        preview: SplitScreenPreview.Settings,
      }),
      {
        type: "actionSheet",
        label: "Device theme",
        listOptions: themeOptions,
        preview: SplitScreenPreview.Theme,
      },
      {
        type: "actionSheet",
        label: "Click sound",
        listOptions: [
          {
            type: "action",
            isSelected: clickSoundEnabled,
            label: `On ${clickSoundEnabled ? "(Current)" : ""}`,
            onSelect: () => setClickSoundEnabled(true),
          },
          {
            type: "action",
            isSelected: !clickSoundEnabled,
            label: `Off ${!clickSoundEnabled ? "(Current)" : ""}`,
            onSelect: () => setClickSoundEnabled(false),
          },
        ],
        preview: SplitScreenPreview.Settings,
      },
      {
        type: "actionSheet",
        label: "Haptic feedback",
        listOptions: [
          {
            type: "action",
            isSelected: hapticsEnabled,
            label: `On ${hapticsEnabled ? "(Current)" : ""}`,
            onSelect: () => setHapticsEnabled(true),
          },
          {
            type: "action",
            isSelected: !hapticsEnabled,
            label: `Off ${!hapticsEnabled ? "(Current)" : ""}`,
            onSelect: () => setHapticsEnabled(false),
          },
        ],
        preview: SplitScreenPreview.Settings,
      },
      {
        type: "actionSheet",
        label: "Fullscreen",
        listOptions: [
          {
            type: "action",
            isSelected: isFullscreen,
            label: `On ${isFullscreen ? "(Current)" : ""}`,
            onSelect: () => void setFullscreen(true),
          },
          {
            type: "action",
            isSelected: !isFullscreen,
            label: `Off ${!isFullscreen ? "(Current)" : ""}`,
            onSelect: () => void setFullscreen(false),
          },
        ],
        preview: SplitScreenPreview.Settings,
      },
      ...getConditionalOption(!!signInOptions, {
        type: "actionSheet",
        label: "Sign in",
        listOptions: signInOptions ?? [],
        preview: SplitScreenPreview.Music,
      }),
      ...getConditionalOption(isYoutubeAuthorized && !isOffline, {
        type: "action",
        label: "Sign out (YouTube Music)",
        onSelect: () => void handleSignOutYoutube(),
        preview: SplitScreenPreview.Service,
      }),
    ],
    [
      isAuthorized,
      isYoutubeAuthorized,
      isOffline,
      themeOptions,
      signInOptions,
      handleSignOutYoutube,
      shuffleMode,
      setShuffleMode,
      repeatMode,
      setRepeatMode,
      clickSoundEnabled,
      setClickSoundEnabled,
      hapticsEnabled,
      setHapticsEnabled,
      isFullscreen,
      setFullscreen,
    ]
  );

  return <SelectableListView viewId="settings" options={options} />;
};

export const SettingsView = Object.assign(_SettingsView, {
  viewConfig: defineView({
    component: _SettingsView,
    type: "split",
    title: "Settings",
    isSplitScreen: true,
    preview: SplitScreenPreview.Settings,
  }),
});
