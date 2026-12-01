import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { ColorScheme } from "@/utils/colorScheme";
import { SELECTED_SERVICE_KEY } from "@/utils/service";
import { DeviceThemeName } from "@/utils/themes";

type StreamingService = "apple" | "spotify" | "youtube";
export type ShuffleMode = "off" | "songs" | "albums";
export type RepeatMode = "off" | "one" | "all";

export const VOLUME_KEY = "ipodVolume";
export const COLOR_SCHEME_KEY = "ipodColorScheme";
export const DEVICE_COLOR_KEY = "ipodSelectedDeviceTheme";
export const SHUFFLE_MODE_KEY = "ipodShuffleMode";
export const REPEAT_MODE_KEY = "ipodRepeatMode";
export const HAPTICS_ENABLED_KEY = "ipodHapticsEnabled";
export const CLICK_SOUND_ENABLED_KEY = "ipodClickSoundEnabled";

export interface SettingsState {
  service?: StreamingService;
  isSpotifyAuthorized: boolean;
  isAppleAuthorized: boolean;
  isYoutubeAuthorized: boolean;
  isOffline: boolean;
  colorScheme: ColorScheme;
  deviceTheme: DeviceThemeName;
  shuffleMode: ShuffleMode;
  repeatMode: RepeatMode;
  hapticsEnabled: boolean;
  clickSoundEnabled: boolean;
}

type SettingsContextType = [
  SettingsState,
  React.Dispatch<React.SetStateAction<SettingsState>>,
];

export const SettingsContext = createContext<SettingsContextType>([
  {} as any,
  () => {},
]);

export type SettingsHook = SettingsState & {
  isAuthorized: boolean;
  setIsSpotifyAuthorized: (val: boolean) => void;
  setIsAppleAuthorized: (val: boolean) => void;
  setIsYoutubeAuthorized: (val: boolean) => void;
  setService: (service?: StreamingService) => void;
  setColorScheme: (colorScheme?: ColorScheme) => void;
  setDeviceTheme: (deviceTheme: DeviceThemeName) => void;
  setShuffleMode: (mode: ShuffleMode) => void;
  setRepeatMode: (mode: RepeatMode) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setClickSoundEnabled: (enabled: boolean) => void;
};

export const useSettings = (): SettingsHook => {
  const [state, setState] = useContext(SettingsContext);

  const setIsSpotifyAuthorized = useCallback(
    (val: boolean) =>
      setState((prevState) => ({
        ...prevState,
        isSpotifyAuthorized: val,
      })),
    [setState]
  );

  const setIsAppleAuthorized = useCallback(
    (val: boolean) =>
      setState((prevState) => ({
        ...prevState,
        isAppleAuthorized: val,
      })),
    [setState]
  );

  const setIsYoutubeAuthorized = useCallback(
    (val: boolean) =>
      setState((prevState) => ({
        ...prevState,
        isYoutubeAuthorized: val,
      })),
    [setState]
  );

  const setService = useCallback(
    (service?: StreamingService) => {
      if (typeof window === "undefined") {
        return;
      }

      setState((prevState) => ({
        ...prevState,
        service,
      }));

      if (service) {
        localStorage.setItem(SELECTED_SERVICE_KEY, service);
      } else {
        localStorage.removeItem(SELECTED_SERVICE_KEY);
      }
    },
    [setState]
  );

  const setDeviceTheme = useCallback(
    (deviceTheme: DeviceThemeName) => {
      setState((prevState) => ({ ...prevState, deviceTheme }));
      localStorage.setItem(DEVICE_COLOR_KEY, deviceTheme);
    },
    [setState]
  );

  const setColorScheme = useCallback(
    (colorScheme?: ColorScheme) => {
      setState((prevState) => {
        const updatedColorScheme =
          (colorScheme ?? prevState.colorScheme === "dark")
            ? "default"
            : "dark";

        localStorage.setItem(COLOR_SCHEME_KEY, `${updatedColorScheme}`);

        return {
          ...prevState,
          colorScheme: updatedColorScheme,
        };
      });
    },
    [setState]
  );

  const setShuffleMode = useCallback(
    (mode: ShuffleMode) => {
      setState((prevState) => ({ ...prevState, shuffleMode: mode }));
      localStorage.setItem(SHUFFLE_MODE_KEY, mode);
    },
    [setState]
  );

  const setRepeatMode = useCallback(
    (mode: RepeatMode) => {
      setState((prevState) => ({ ...prevState, repeatMode: mode }));
      localStorage.setItem(REPEAT_MODE_KEY, mode);
    },
    [setState]
  );

  const setHapticsEnabled = useCallback(
    (enabled: boolean) => {
      setState((prevState) => ({ ...prevState, hapticsEnabled: enabled }));
      localStorage.setItem(HAPTICS_ENABLED_KEY, enabled ? "true" : "false");
    },
    [setState]
  );

  const setClickSoundEnabled = useCallback(
    (enabled: boolean) => {
      setState((prevState) => ({ ...prevState, clickSoundEnabled: enabled }));
      localStorage.setItem(CLICK_SOUND_ENABLED_KEY, enabled ? "true" : "false");
    },
    [setState]
  );

  return {
    ...state,
    isAuthorized:
      state.isAppleAuthorized ||
      state.isSpotifyAuthorized ||
      state.isYoutubeAuthorized,
    setIsSpotifyAuthorized,
    setIsAppleAuthorized,
    setIsYoutubeAuthorized,
    setService,
    setColorScheme,
    setDeviceTheme,
    setShuffleMode,
    setRepeatMode,
    setHapticsEnabled,
    setClickSoundEnabled,
  };
};

interface Props {
  children: React.ReactNode;
}

export const SettingsProvider = ({ children }: Props) => {
  const [settingsState, setSettingsState] = useState<SettingsState>({
    isAppleAuthorized: false,
    isSpotifyAuthorized: false,
    isYoutubeAuthorized: false,
    isOffline: false,
    service: undefined,
    colorScheme: "default",
    deviceTheme: "silver",
    shuffleMode: "off",
    repeatMode: "off",
    hapticsEnabled: true,
    clickSoundEnabled: true,
  });

  const handleMount = useCallback(() => {
    setSettingsState((prevState) => ({
      ...prevState,
      isOffline: !navigator.onLine,
      service:
        (localStorage.getItem(SELECTED_SERVICE_KEY) as StreamingService) ??
        undefined,
      colorScheme:
        (localStorage.getItem(COLOR_SCHEME_KEY) as ColorScheme) ?? "default",
      deviceTheme:
        (localStorage.getItem(DEVICE_COLOR_KEY) as DeviceThemeName) ?? "silver",
      shuffleMode:
        (localStorage.getItem(SHUFFLE_MODE_KEY) as ShuffleMode) ?? "off",
      repeatMode:
        (localStorage.getItem(REPEAT_MODE_KEY) as RepeatMode) ?? "off",
      hapticsEnabled: localStorage.getItem(HAPTICS_ENABLED_KEY) !== "false", // Default to true
      clickSoundEnabled:
        localStorage.getItem(CLICK_SOUND_ENABLED_KEY) !== "false", // Default to true
    }));
  }, []);

  useEffect(() => {
    handleMount();
  }, [handleMount]);

  useEffect(() => {
    const syncOnlineStatus = () =>
      setSettingsState((prev) => {
        const offline = !navigator.onLine;
        if (prev.isOffline === offline) return prev;
        return { ...prev, isOffline: offline };
      });

    window.addEventListener("offline", syncOnlineStatus);
    window.addEventListener("online", syncOnlineStatus);

    return () => {
      window.removeEventListener("offline", syncOnlineStatus);
      window.removeEventListener("online", syncOnlineStatus);
    };
  }, []);

  return (
    <SettingsContext.Provider value={[settingsState, setSettingsState]}>
      {children}
    </SettingsContext.Provider>
  );
};

export default useSettings;
