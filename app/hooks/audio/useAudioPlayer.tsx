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
import { API_URL } from "@/utils/constants/api";

const defaultPlaybackInfoState = {
  isPlaying: false,
  isPaused: false,
  isLoading: false,
  currentTime: 0,
  timeRemaining: 0,
  percent: 0,
  duration: 0,
};

const extractSongsFromQueueOptions = (
  queueOptions: MediaApi.QueueOptions
): MediaApi.Song[] =>
  queueOptions.album?.songs ??
  queueOptions.playlist?.songs ??
  queueOptions.songs ??
  (queueOptions.song ? [queueOptions.song] : []);

interface AudioPlayerState {
  playbackInfo: typeof defaultPlaybackInfoState;
  nowPlayingItem?: MediaApi.MediaItem;
  queue: MediaApi.Song[];
  queuePosition: number;
  volume: number;
  shuffleMode: ShuffleMode;
  repeatMode: RepeatMode;
  play: (queueOptions: MediaApi.QueueOptions) => Promise<void>;
  playNext: (queueOptions: MediaApi.QueueOptions) => Promise<void>;
  addToQueue: (queueOptions: MediaApi.QueueOptions) => Promise<void>;
  jumpToQueueIndex: (index: number) => Promise<void>;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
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
  const [queue, setQueue] = useState<MediaApi.Song[]>([]);
  const [queuePosition, setQueuePosition] = useState(0);
  const youtubeQueue = useRef<MediaApi.Song[]>([]);
  const youtubeQueuePosition = useRef(0);
  const youtubeStartedAt = useRef<number | undefined>(undefined);
  const isPlayingRef = useRef(false);
  isPlayingRef.current = playbackInfo.isPlaying;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const [useIframeFallback, setUseIframeFallback] = useState(false);
  const useIframeFallbackRef = useRef(false);
  useIframeFallbackRef.current = useIframeFallback;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const keepAliveAudioRef = useRef<HTMLAudioElement | null>(null);

  const startKeepAliveAudio = useCallback(() => {
    if (typeof window === "undefined") return;
    if (!keepAliveAudioRef.current) {
      // Minimal valid 1-sample silent WAV data URI so Android/Brave registers an active parent MediaSession
      const audio = new Audio(
        "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA"
      );
      audio.loop = true;
      audio.volume = 0.001;
      keepAliveAudioRef.current = audio;
    }
    void keepAliveAudioRef.current.play().catch(() => {});
  }, []);

  const stopKeepAliveAudio = useCallback(() => {
    keepAliveAudioRef.current?.pause();
  }, []);

  const hasNowPlayingItem = !!nowPlayingItem;

  const syncQueueState = useCallback(
    (nextQueue: MediaApi.Song[], nextPos: number) => {
      youtubeQueue.current = nextQueue;
      youtubeQueuePosition.current = nextPos;
      setQueue([...nextQueue]);
      setQueuePosition(nextPos);
    },
    []
  );

  const sendYoutubeCommand = useCallback(
    (func: string, args: unknown[] = []) => {
      const frame = document.getElementById(
        "youtube-music-player"
      ) as HTMLIFrameElement | null;
      frame?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func, args }),
        "*"
      );
    },
    []
  );

  const playSongAt = useCallback(
    (
      songs: MediaApi.Song[],
      index: number,
      playlistMeta?: { name?: string; artworkUrl?: string }
    ) => {
      const song = songs[index];
      if (!song) return;
      stopKeepAliveAudio();
      setUseIframeFallback(false);
      youtubeStartedAt.current = Date.now();
      setNowPlayingItem({
        ...song,
        playlistName: playlistMeta?.name,
        playlistArtworkUrl: playlistMeta?.artworkUrl,
      });
      setPlaybackInfo({
        ...defaultPlaybackInfoState,
        isPlaying: true,
        isLoading: true,
        duration: song.duration,
      });
    },
    [stopKeepAliveAudio]
  );

  const play = useCallback(
    async (queueOptions: MediaApi.QueueOptions) => {
      if (!isYoutubeAuthorized) {
        throw new Error("Unable to play: YouTube Music is not connected");
      }

      const songs = extractSongsFromQueueOptions(queueOptions);
      if (!songs.length) {
        throw new Error("Unable to play: the YouTube Music queue is empty");
      }

      const startPosition = Math.min(
        Math.max(queueOptions.startPosition ?? 0, 0),
        songs.length - 1
      );
      syncQueueState([...songs], startPosition);
      playSongAt(songs, startPosition, {
        name: queueOptions.playlist?.name,
        artworkUrl: queueOptions.playlist?.artwork?.url,
      });
    },
    [isYoutubeAuthorized, playSongAt, syncQueueState]
  );

  const playNext = useCallback(
    async (queueOptions: MediaApi.QueueOptions) => {
      const songs = extractSongsFromQueueOptions(queueOptions);
      if (!songs.length) return;

      if (!youtubeQueue.current.length || !nowPlayingItem) {
        await play(queueOptions);
        return;
      }

      const insertAt = youtubeQueuePosition.current + 1;
      const nextQueue = [
        ...youtubeQueue.current.slice(0, insertAt),
        ...songs,
        ...youtubeQueue.current.slice(insertAt),
      ];
      syncQueueState(nextQueue, youtubeQueuePosition.current);
    },
    [nowPlayingItem, play, syncQueueState]
  );

  const addToQueue = useCallback(
    async (queueOptions: MediaApi.QueueOptions) => {
      const songs = extractSongsFromQueueOptions(queueOptions);
      if (!songs.length) return;

      if (!youtubeQueue.current.length || !nowPlayingItem) {
        await play(queueOptions);
        return;
      }

      const nextQueue = [...youtubeQueue.current, ...songs];
      syncQueueState(nextQueue, youtubeQueuePosition.current);
    },
    [nowPlayingItem, play, syncQueueState]
  );

  const jumpToQueueIndex = useCallback(
    async (index: number) => {
      if (index < 0 || index >= youtubeQueue.current.length) return;
      syncQueueState(youtubeQueue.current, index);
      playSongAt(youtubeQueue.current, index);
    },
    [playSongAt, syncQueueState]
  );

  const removeFromQueue = useCallback(
    (index: number) => {
      if (index < 0 || index >= youtubeQueue.current.length) return;
      if (index === youtubeQueuePosition.current) return;
      const nextQueue = youtubeQueue.current.filter((_, i) => i !== index);
      const nextPos =
        index < youtubeQueuePosition.current
          ? youtubeQueuePosition.current - 1
          : youtubeQueuePosition.current;
      syncQueueState(nextQueue, nextPos);
    },
    [syncQueueState]
  );

  const clearQueue = useCallback(() => {
    const current = youtubeQueue.current[youtubeQueuePosition.current];
    if (current) {
      syncQueueState([current], 0);
    } else {
      syncQueueState([], 0);
    }
  }, [syncQueueState]);

  const pause = useCallback(async () => {
    stopKeepAliveAudio();
    if (!useIframeFallbackRef.current && audioRef.current) {
      audioRef.current.pause();
    } else {
      sendYoutubeCommand("pauseVideo");
    }
    youtubeStartedAt.current = undefined;
    setPlaybackInfo((state) => ({
      ...state,
      isPlaying: false,
      isPaused: true,
    }));
  }, [sendYoutubeCommand, stopKeepAliveAudio]);

  const togglePlayPause = useCallback(async () => {
    if (!hasNowPlayingItem) {
      return;
    }

    const currentlyPlaying = isPlayingRef.current;
    if (!useIframeFallbackRef.current && audioRef.current) {
      if (currentlyPlaying) {
        audioRef.current.pause();
      } else {
        void audioRef.current.play().catch(() => {});
      }
    } else {
      sendYoutubeCommand(currentlyPlaying ? "pauseVideo" : "playVideo");
      if (currentlyPlaying) {
        stopKeepAliveAudio();
      } else {
        startKeepAliveAudio();
      }
    }
    if (currentlyPlaying) {
      youtubeStartedAt.current = undefined;
    } else {
      youtubeStartedAt.current = Date.now();
    }
    setPlaybackInfo((state) => ({
      ...state,
      isPlaying: !currentlyPlaying,
      isPaused: currentlyPlaying,
    }));
  }, [
    hasNowPlayingItem,
    sendYoutubeCommand,
    startKeepAliveAudio,
    stopKeepAliveAudio,
  ]);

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
        syncQueueState(youtubeQueue.current, nextPosition);
        playSongAt(youtubeQueue.current, nextPosition);
      } else if (repeatMode === "all" && youtubeQueue.current.length) {
        syncQueueState(youtubeQueue.current, 0);
        playSongAt(youtubeQueue.current, 0);
      }
    } finally {
      setPlaybackInfo((prevState) => ({
        ...prevState,
        isLoading: false,
      }));
    }
  }, [nowPlayingItem, playSongAt, repeatMode, syncQueueState]);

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
        syncQueueState(youtubeQueue.current, previousPosition);
        playSongAt(youtubeQueue.current, previousPosition);
      }
    } finally {
      setPlaybackInfo((prevState) => ({
        ...prevState,
        isLoading: false,
      }));
    }
  }, [nowPlayingItem, playSongAt, syncQueueState]);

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
      if (!useIframeFallbackRef.current && audioRef.current) {
        audioRef.current.currentTime = time;
      } else {
        sendYoutubeCommand("seekTo", [time, true]);
      }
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
      if (audioRef.current) {
        audioRef.current.volume = newVolume;
      }
      sendYoutubeCommand("setVolume", [Math.round(newVolume * 100)]);
      localStorage.setItem(VOLUME_KEY, `${newVolume}`);
      setVolume(newVolume);
    },
    [sendYoutubeCommand]
  );

  const reset = useCallback(() => {
    stopKeepAliveAudio();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute("src");
      audioRef.current.load();
    }
    sendYoutubeCommand("stopVideo");
    setUseIframeFallback(false);
    syncQueueState([], 0);
    youtubeStartedAt.current = undefined;

    setNowPlayingItem(undefined);
    setPlaybackInfo(defaultPlaybackInfoState);
  }, [sendYoutubeCommand, stopKeepAliveAudio, syncQueueState]);

  const handleSetShuffleMode = useCallback(
    async (mode: ShuffleMode) => {
      updateShuffleModeSetting(mode);

      if (mode !== "off" && youtubeQueue.current.length > 1) {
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
        const nextQueue = currentSong
          ? [currentSong, ...remainingSongs]
          : remainingSongs;
        syncQueueState(nextQueue, 0);
      }
    },
    [syncQueueState, updateShuffleModeSetting]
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

  // Sync real currentTime/duration/state and auto-advance from YouTube iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== "https://www.youtube-nocookie.com") return;
      try {
        const data =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data?.event === "infoDelivery" && data?.info) {
          const info = data.info as {
            currentTime?: number;
            duration?: number;
            playerState?: number;
          };
          setPlaybackInfo((prev) => {
            const nextDuration =
              typeof info.duration === "number" && info.duration > 0
                ? info.duration
                : prev.duration;
            const nextTime =
              typeof info.currentTime === "number"
                ? info.currentTime
                : prev.currentTime;
            const boundedTime =
              nextDuration > 0 ? Math.min(nextTime, nextDuration) : nextTime;
            const nextIsPlaying =
              typeof info.playerState === "number"
                ? info.playerState === 1
                : prev.isPlaying;
            const nextIsPaused =
              typeof info.playerState === "number"
                ? info.playerState === 2
                : prev.isPaused;
            const nextIsLoading =
              typeof info.playerState === "number"
                ? info.playerState === 3
                : prev.isLoading;
            return {
              ...prev,
              currentTime: boundedTime,
              duration: nextDuration,
              timeRemaining: Math.max(nextDuration - boundedTime, 0),
              percent:
                nextDuration > 0 ? (boundedTime / nextDuration) * 100 : 0,
              isPlaying: nextIsPlaying,
              isPaused: nextIsPaused,
              isLoading: nextIsLoading,
            };
          });
          if (info.playerState === 0) {
            if (repeatMode === "one") {
              void seekToTime(0);
              sendYoutubeCommand("playVideo");
            } else {
              void skipNext();
            }
          }
          return;
        }
        if (data?.event === "onStateChange" && data?.info === 0) {
          if (repeatMode === "one") {
            void seekToTime(0);
            sendYoutubeCommand("playVideo");
          } else {
            void skipNext();
          }
        }
      } catch {
        // Ignore non-JSON messages
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [repeatMode, seekToTime, sendYoutubeCommand, skipNext]);

  // Keep background playback active when switching apps or locking screen on Android/Brave
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "hidden" &&
        isPlayingRef.current &&
        useIframeFallbackRef.current
      ) {
        startKeepAliveAudio();
        setTimeout(() => {
          if (isPlayingRef.current && useIframeFallbackRef.current) {
            sendYoutubeCommand("playVideo");
          }
        }, 150);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [sendYoutubeCommand, startKeepAliveAudio]);

  // Register Media Session API for laptop/OS media keys and Android lockscreen controls
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    const ms = navigator.mediaSession;
    if (nowPlayingItem) {
      ms.metadata = new MediaMetadata({
        title: nowPlayingItem.name,
        artist: nowPlayingItem.artistName ?? "YouTube Music",
        album: nowPlayingItem.albumName ?? "",
        artwork: nowPlayingItem.artwork?.url
          ? [{ src: nowPlayingItem.artwork.url }]
          : [],
      });
      ms.playbackState = playbackInfo.isPlaying ? "playing" : "paused";
    } else {
      ms.metadata = null;
      ms.playbackState = "none";
    }
    ms.setActionHandler("play", () => {
      if (!isPlayingRef.current) {
        void togglePlayPause();
      }
    });
    ms.setActionHandler("pause", () => void pause());
    ms.setActionHandler("nexttrack", () => void skipNext());
    ms.setActionHandler("previoustrack", () => void skipPrevious());
    ms.setActionHandler("seekto", (details) => {
      if (typeof details.seekTime === "number") {
        void seekToTime(details.seekTime);
      }
    });
  }, [
    nowPlayingItem,
    pause,
    playbackInfo.isPlaying,
    seekToTime,
    skipNext,
    skipPrevious,
    togglePlayPause,
  ]);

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
        queue,
        queuePosition,
        volume,
        shuffleMode,
        repeatMode,
        play,
        playNext,
        addToQueue,
        jumpToQueueIndex,
        removeFromQueue,
        clearQueue,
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
      {nowPlayingItem && !useIframeFallback && (
        <audio
          ref={audioRef}
          key={nowPlayingItem.id}
          src={`${API_URL}/youtube-music?action=stream&id=${encodeURIComponent(nowPlayingItem.id)}`}
          autoPlay
          playsInline
          preload="auto"
          style={{ display: "none" }}
          onLoadedMetadata={(e) => {
            const audio = e.currentTarget;
            audio.volume = volumeRef.current;
            const duration =
              Number.isFinite(audio.duration) && audio.duration > 0
                ? audio.duration
                : nowPlayingItem.duration;
            setPlaybackInfo((prev) => ({
              ...prev,
              duration,
              timeRemaining: Math.max(duration - audio.currentTime, 0),
              percent: duration > 0 ? (audio.currentTime / duration) * 100 : 0,
              isLoading: false,
            }));
          }}
          onTimeUpdate={(e) => {
            const audio = e.currentTarget;
            const duration =
              Number.isFinite(audio.duration) && audio.duration > 0
                ? audio.duration
                : nowPlayingItem.duration;
            const currentTime = audio.currentTime;
            const boundedTime =
              duration > 0 ? Math.min(currentTime, duration) : currentTime;
            setPlaybackInfo((prev) => ({
              ...prev,
              currentTime: boundedTime,
              duration,
              timeRemaining: Math.max(duration - boundedTime, 0),
              percent: duration > 0 ? (boundedTime / duration) * 100 : 0,
              isLoading: false,
            }));
          }}
          onPlay={() => {
            setPlaybackInfo((prev) => ({
              ...prev,
              isPlaying: true,
              isPaused: false,
              isLoading: false,
            }));
          }}
          onPause={() => {
            setPlaybackInfo((prev) => ({
              ...prev,
              isPlaying: false,
              isPaused: true,
            }));
          }}
          onWaiting={() => {
            setPlaybackInfo((prev) => ({
              ...prev,
              isLoading: true,
            }));
          }}
          onEnded={(e) => {
            if (repeatMode === "one") {
              e.currentTarget.currentTime = 0;
              void e.currentTarget.play().catch(() => {});
            } else {
              void skipNext();
            }
          }}
          onError={() => {
            setUseIframeFallback(true);
            startKeepAliveAudio();
          }}
        />
      )}
      {nowPlayingItem && useIframeFallback && (
        <iframe
          id="youtube-music-player"
          title={`YouTube Music: ${nowPlayingItem.name}`}
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(nowPlayingItem.id)}?autoplay=1&playsinline=1&controls=1&enablejsapi=1&rel=0${typeof window !== "undefined" ? `&origin=${encodeURIComponent(window.location.origin)}` : ""}`}
          allow="autoplay; encrypted-media; picture-in-picture; web-share"
          style={{
            position: "fixed",
            bottom: 0,
            right: 0,
            width: "240px",
            height: "135px",
            zIndex: -1,
            opacity: 0.01,
            pointerEvents: "none",
            border: 0,
          }}
          onLoad={(event) => {
            event.currentTarget.contentWindow?.postMessage(
              JSON.stringify({
                event: "listening",
                id: 1,
                channel: "widget",
              }),
              "*"
            );
          }}
        />
      )}
    </AudioPlayerContext.Provider>
  );
};

export default useAudioPlayer;
