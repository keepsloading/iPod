import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { useEventListener, useHapticFeedback } from "@/hooks";
import {
  useSettings,
  VOLUME_KEY,
  ShuffleMode,
  RepeatMode,
} from "..";
import { IpodEvent } from "@/utils/events";

const defaultPlaybackInfoState = {
  isPlaying: false,
  isPaused: false,
  isLoading: false,
  currentTime: 0,
  timeRemaining: 0,
  percent: 0,
  duration: 0,
};

interface AudioPlayerState {
  playbackInfo: typeof defaultPlaybackInfoState;
  nowPlayingItem?: MediaApi.MediaItem;
  volume: number;
  shuffleMode: ShuffleMode;
  repeatMode: RepeatMode;
  play: (queueOptions: MediaApi.QueueOptions) => Promise<void>;
  pause: () => Promise<void>;
  seekToTime: (time: number) => Promise<void>;
  setVolume: (volume: number) => void;
  setShuffleMode: (mode: ShuffleMode) => Promise<void>;
  setRepeatMode: (mode: RepeatMode) => Promise<void>;
  skipNext: () => Promise<void>;
  skipPrevious: () => Promise<void>;
  togglePlayPause: () => Promise<void>;
  updateNowPlayingItem: () => Promise<void>;
  updatePlaybackInfo: () => Promise<void>;
  reset: () => void;
}

// Context initialized with empty object - actual value provided by AudioPlayerProvider
export const AudioPlayerContext = createContext<AudioPlayerState>(
  {} as AudioPlayerState
);

type AudioPlayerHook = AudioPlayerState;

export const useAudioPlayer = (): AudioPlayerHook => {
  const state = useContext(AudioPlayerContext);

  return state;
};

interface Props {
  children: React.ReactNode;
}

export const AudioPlayerProvider = ({ children }: Props) => {
  const {
    isYoutubeAuthorized,
    shuffleMode,
    repeatMode,
    setShuffleMode: updateShuffleModeSetting,
    setRepeatMode: updateRepeatModeSetting,
  } = useSettings();
  const [volume, setVolume] = useState(0.5);
  const [nowPlayingItem, setNowPlayingItem] = useState<MediaApi.MediaItem>();
  const [playbackInfo, setPlaybackInfo] = useState(defaultPlaybackInfoState);
  const youtubeQueue = useRef<MediaApi.Song[]>([]);
  const youtubeQueuePosition = useRef(0);
  const youtubeStartedAt = useRef<number | undefined>(undefined);

  const hasNowPlayingItem = !!nowPlayingItem;

  const sendYoutubeCommand = useCallback(
    (func: string, args: unknown[] = []) => {
      const frame = document.getElementById(
        "youtube-music-player"
      ) as HTMLIFrameElement | null;
      frame?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func, args }),
        "https://www.youtube-nocookie.com"
      );
    },
    []
  );

  const play = useCallback(
    async (queueOptions: MediaApi.QueueOptions) => {
      if (!isYoutubeAuthorized) {
        throw new Error("Unable to play: YouTube Music is not connected");
      }

      const songs =
        queueOptions.album?.songs ??
        queueOptions.playlist?.songs ??
        queueOptions.songs ??
        (queueOptions.song ? [queueOptions.song] : []);
      if (!songs.length) {
        throw new Error("Unable to play: the YouTube Music queue is empty");
      }

      const startPosition = Math.min(
        Math.max(queueOptions.startPosition ?? 0, 0),
        songs.length - 1
      );
      youtubeQueue.current = [...songs];
      youtubeQueuePosition.current = startPosition;
      const song = songs[startPosition];
      youtubeStartedAt.current = Date.now();
      setNowPlayingItem({
        ...song,
        playlistName: queueOptions.playlist?.name,
        playlistArtworkUrl: queueOptions.playlist?.artwork?.url,
      });
      setPlaybackInfo({
        ...defaultPlaybackInfoState,
        isPlaying: true,
        duration: song.duration,
      });
    },
    [isYoutubeAuthorized]
  );

  const pause = useCallback(async () => {
    sendYoutubeCommand("pauseVideo");
    youtubeStartedAt.current = undefined;
    setPlaybackInfo((state) => ({
      ...state,
      isPlaying: false,
      isPaused: true,
    }));
  }, [sendYoutubeCommand]);

  const togglePlayPause = useCallback(async () => {
    if (!hasNowPlayingItem) {
      return;
    }

    sendYoutubeCommand(playbackInfo.isPlaying ? "pauseVideo" : "playVideo");
    if (playbackInfo.isPlaying) {
      youtubeStartedAt.current = undefined;
    } else {
      youtubeStartedAt.current = Date.now();
    }
    setPlaybackInfo((state) => ({
      ...state,
      isPlaying: !state.isPlaying,
      isPaused: state.isPlaying,
    }));
  }, [hasNowPlayingItem, playbackInfo.isPlaying, sendYoutubeCommand]);

  const skipNext = useCallback(async () => {
    if (!nowPlayingItem) {
      return;
    }

    setPlaybackInfo((prevState) => ({
      ...prevState,
      isLoading: true,
    }));

    try {
      const nextPosition = youtubeQueuePosition.current + 1;
      if (nextPosition < youtubeQueue.current.length) {
        youtubeQueuePosition.current = nextPosition;
        const song = youtubeQueue.current[nextPosition];
        youtubeStartedAt.current = Date.now();
        setNowPlayingItem(song);
        setPlaybackInfo({
          ...defaultPlaybackInfoState,
          isPlaying: true,
          duration: song.duration,
        });
      } else if (repeatMode === "all" && youtubeQueue.current.length) {
        youtubeQueuePosition.current = 0;
        const song = youtubeQueue.current[0];
        youtubeStartedAt.current = Date.now();
        setNowPlayingItem(song);
        setPlaybackInfo({
          ...defaultPlaybackInfoState,
          isPlaying: true,
          duration: song.duration,
        });
      }
    } finally {
      setPlaybackInfo((prevState) => ({
        ...prevState,
        isLoading: false,
      }));
    }
  }, [nowPlayingItem, repeatMode]);

  const skipPrevious = useCallback(async () => {
    if (!nowPlayingItem) {
      return;
    }

    setPlaybackInfo((prevState) => ({
      ...prevState,
      isLoading: true,
    }));

    try {
      const previousPosition = youtubeQueuePosition.current - 1;
      if (previousPosition >= 0) {
        youtubeQueuePosition.current = previousPosition;
        const song = youtubeQueue.current[previousPosition];
        youtubeStartedAt.current = Date.now();
        setNowPlayingItem(song);
        setPlaybackInfo({
          ...defaultPlaybackInfoState,
          isPlaying: true,
          duration: song.duration,
        });
      }
    } finally {
      setPlaybackInfo((prevState) => ({
        ...prevState,
        isLoading: false,
      }));
    }
  }, [nowPlayingItem]);

  const updateNowPlayingItem = useCallback(async () => {
    setNowPlayingItem(nowPlayingItem);
  }, [nowPlayingItem]);

  const updatePlaybackInfo = useCallback(async () => {
    if (!nowPlayingItem) return;

    const currentTime =
      playbackInfo.isPlaying && youtubeStartedAt.current
        ? playbackInfo.currentTime +
          (Date.now() - youtubeStartedAt.current) / 1000
        : playbackInfo.currentTime;
    youtubeStartedAt.current = playbackInfo.isPlaying
      ? Date.now()
      : undefined;
    const duration = nowPlayingItem.duration;
    const boundedTime =
      duration > 0 ? Math.min(currentTime, duration) : currentTime;
    setPlaybackInfo((state) => ({
      ...state,
      currentTime: boundedTime,
      timeRemaining: Math.max(duration - boundedTime, 0),
      percent: duration > 0 ? (boundedTime / duration) * 100 : 0,
      duration,
    }));
  }, [nowPlayingItem, playbackInfo]);

  const seekToTime = useCallback(
    async (time: number) => {
      sendYoutubeCommand("seekTo", [time, true]);
      youtubeStartedAt.current = Date.now();
      setPlaybackInfo((state) => ({
        ...state,
        currentTime: time,
        timeRemaining: Math.max(state.duration - time, 0),
        percent: state.duration > 0 ? (time / state.duration) * 100 : 0,
      }));
    },
    [sendYoutubeCommand]
  );

  const handleChangeVolume = useCallback(
    (newVolume: number) => {
      sendYoutubeCommand("setVolume", [Math.round(newVolume * 100)]);
      localStorage.setItem(VOLUME_KEY, `${newVolume}`);
      setVolume(newVolume);
    },
    [sendYoutubeCommand]
  );

  const reset = useCallback(() => {
    sendYoutubeCommand("stopVideo");
    youtubeQueue.current = [];
    youtubeQueuePosition.current = 0;
    youtubeStartedAt.current = undefined;

    setNowPlayingItem(undefined);
    setPlaybackInfo(defaultPlaybackInfoState);
  }, [sendYoutubeCommand]);

  const handleSetShuffleMode = useCallback(
    async (mode: ShuffleMode) => {
      updateShuffleModeSetting(mode);

      if (mode !== "off") {
        const currentSong = youtubeQueue.current[youtubeQueuePosition.current];
        const remainingSongs = youtubeQueue.current.filter(
          (_song, index) => index !== youtubeQueuePosition.current
        );
        for (let index = remainingSongs.length - 1; index > 0; index--) {
          const randomIndex = Math.floor(Math.random() * (index + 1));
          [remainingSongs[index], remainingSongs[randomIndex]] = [
            remainingSongs[randomIndex],
            remainingSongs[index],
          ];
        }
        youtubeQueue.current = currentSong
          ? [currentSong, ...remainingSongs]
          : remainingSongs;
        youtubeQueuePosition.current = 0;
      }
    },
    [updateShuffleModeSetting]
  );

  const handleSetRepeatMode = useCallback(
    async (mode: RepeatMode) => {
      updateRepeatModeSetting(mode);
    },
    [updateRepeatModeSetting]
  );

  const { triggerHaptics } = useHapticFeedback();

  const handlePlayPauseClick = useCallback(() => {
    triggerHaptics();
    void togglePlayPause();
  }, [togglePlayPause, triggerHaptics]);

  const handleSkipNext = useCallback(() => {
    triggerHaptics();
    void skipNext();
  }, [skipNext, triggerHaptics]);

  const handleSkipPrevious = useCallback(() => {
    triggerHaptics();
    void skipPrevious();
  }, [skipPrevious, triggerHaptics]);

  useEventListener<IpodEvent>("playpauseclick", handlePlayPauseClick);
  useEventListener<IpodEvent>("forwardclick", handleSkipNext);
  useEventListener<IpodEvent>("backwardclick", handleSkipPrevious);

  // Initialize volume when YouTube Music is authorized
  useEffect(() => {
    if (isYoutubeAuthorized) {
      const savedVolume = parseFloat(localStorage.getItem(VOLUME_KEY) ?? "0.5");
      handleChangeVolume(savedVolume);
    }
  }, [handleChangeVolume, isYoutubeAuthorized]);

  return (
    <AudioPlayerContext.Provider
      value={{
        playbackInfo,
        nowPlayingItem,
        volume,
        shuffleMode,
        repeatMode,
        play,
        pause,
        seekToTime,
        setVolume: handleChangeVolume,
        setShuffleMode: handleSetShuffleMode,
        setRepeatMode: handleSetRepeatMode,
        togglePlayPause,
        updateNowPlayingItem,
        updatePlaybackInfo,
        skipNext,
        skipPrevious,
        reset,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
};

export default useAudioPlayer;
