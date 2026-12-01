import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  useEventListener,
  useMKEventListener,
  useHapticFeedback,
} from "@/hooks";
import * as ConversionUtils from "@/utils/conversion";
import { spotifyApi } from "@/utils/spotifyApi";

import {
  useMusicKit,
  useSettings,
  useSpotifySDK,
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
    service,
    isSpotifyAuthorized,
    isAppleAuthorized,
    isYoutubeAuthorized,
    shuffleMode,
    repeatMode,
    setShuffleMode: updateShuffleModeSetting,
    setRepeatMode: updateRepeatModeSetting,
  } = useSettings();
  const { spotifyPlayer, accessToken, deviceId, refreshAccessToken } =
    useSpotifySDK();
  const { music } = useMusicKit();
  const [volume, setVolume] = useState(0.5);
  const [nowPlayingItem, setNowPlayingItem] = useState<MediaApi.MediaItem>();
  const [playbackInfo, setPlaybackInfo] = useState(defaultPlaybackInfoState);
  const youtubeQueue = useRef<MediaApi.Song[]>([]);
  const youtubeQueuePosition = useRef(0);
  const youtubeStartedAt = useRef<number | undefined>(undefined);

  const hasNowPlayingItem = !!nowPlayingItem;

  const updateSpotifyPlayerState = useCallback(
    async (endpoint: string) => {
      if (!accessToken) return;
      await spotifyApi({
        endpoint: `me/player/${endpoint}`,
        method: "PUT",
        accessToken,
        onTokenExpired: refreshAccessToken,
      });
    },
    [accessToken, refreshAccessToken]
  );

  const playAppleMusic = useCallback(
    async (queueOptions: MediaApi.QueueOptions) => {
      if (!isAppleAuthorized) {
        throw new Error("Unable to play: Not authorized");
      }

      // MusicKit JS V3 doesn't support passing a single playlist id to the queue.
      // Workaround: extract the song ids instead.
      const playlistSongs = queueOptions.playlist?.songs?.map(({ id }) => id);

      // When startPosition is provided with an album, MusicKit ignores it.
      // Workaround: pass the album's songs as individual song IDs.
      const albumSongs = queueOptions.album?.songs?.map((song) => song.id);

      // MusicKit JS V3 expects only a single media type with no empty keys.
      const queue: Partial<MusicKit.SetQueueOptions> = {};

      if (albumSongs) {
        queue.songs = albumSongs;
      } else if (queueOptions.album?.id) {
        queue.album = queueOptions.album.id;
      } else if (playlistSongs) {
        queue.songs = playlistSongs;
      } else if (queueOptions.songs) {
        queue.songs = queueOptions.songs.map((song) => song.url);
      } else if (queueOptions.song?.id) {
        queue.song = queueOptions.song.id;
      }

      await music.setQueue(queue);

      // Jump to the selected track if needed (MusicKit defaults to index 0)
      if (queueOptions.startPosition) {
        await music.changeToMediaAtIndex(queueOptions.startPosition);
      }

      // Only call play() if not already playing (changeToMediaAtIndex may auto-start playback)
      if (!music.isPlaying) {
        await music.play();
      }
    },
    [isAppleAuthorized, music]
  );

  const playSpotify = useCallback(
    async (queueOptions: MediaApi.QueueOptions) => {
      if (!isSpotifyAuthorized) {
        throw new Error("Unable to play: Not authorized");
      }

      // Safari on iOS requires a user interaction to activate the player.
      // This function exists in the Spotify SDK, but is not present in the types.
      if (spotifyPlayer && "activateElement" in spotifyPlayer) {
        await (
          spotifyPlayer as Spotify.Player & {
            activateElement: () => Promise<void>;
          }
        ).activateElement();
      }

      // Spotify only accepts a list of song URIs, so we'll look through each media type provided for songs.
      const uris = [
        ...(queueOptions.album?.songs?.map((song) => song.url) ?? []),
        ...(queueOptions.playlist?.songs?.map((song) => song.url) ?? []),
        ...(queueOptions.songs?.map((song) => song.url) ?? []),
        queueOptions.song?.url,
      ].filter((uri): uri is string => !!uri);

      setPlaybackInfo((prevState) => ({
        ...prevState,
        isLoading: true,
      }));

      try {
        const body: { uris: string[]; offset?: { position: number } } = {
          uris,
        };

        if (queueOptions.startPosition !== undefined) {
          body.offset = { position: queueOptions.startPosition };
        }

        const playRequest = spotifyApi({
          endpoint: `me/player/play`,
          method: "PUT",
          params: { device_id: deviceId },
          body,
          accessToken: accessToken!,
          onTokenExpired: refreshAccessToken,
        });

        // Best-effort shuffle runs in parallel with play to avoid delaying track start
        const shuffleRequest = (async () => {
          const shouldShuffle = shuffleMode !== "off";
          try {
            await updateSpotifyPlayerState(
              `shuffle?state=${shouldShuffle}&device_id=${deviceId}`
            );
          } catch {
            // Shuffle is best-effort; don't block playback
          }
        })();

        await Promise.all([playRequest, shuffleRequest]);
      } finally {
        setPlaybackInfo((prevState) => ({
          ...prevState,
          isLoading: false,
        }));
      }
    },
    [
      accessToken,
      deviceId,
      isSpotifyAuthorized,
      refreshAccessToken,
      shuffleMode,
      spotifyPlayer,
      updateSpotifyPlayerState,
    ]
  );

  const playYoutube = useCallback(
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

  const play = useCallback(
    async (queueOptions: MediaApi.QueueOptions) => {
      switch (service) {
        case "apple":
          await playAppleMusic(queueOptions);
          break;
        case "spotify":
          await playSpotify(queueOptions);
          break;
        case "youtube":
          await playYoutube(queueOptions);
          break;
        default:
          throw new Error("Unable to play: service not specified");
      }
    },
    [playAppleMusic, playSpotify, playYoutube, service]
  );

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

  const pause = useCallback(async () => {
    switch (service) {
      case "apple":
        return music.pause();
      case "spotify":
        return spotifyPlayer?.pause();
      case "youtube":
        sendYoutubeCommand("pauseVideo");
        youtubeStartedAt.current = undefined;
        setPlaybackInfo((state) => ({
          ...state,
          isPlaying: false,
          isPaused: true,
        }));
        return;
      default:
        throw new Error("Unable to pause: no service specified");
    }
  }, [music, sendYoutubeCommand, service, spotifyPlayer]);

  const togglePlayPause = useCallback(async () => {
    if (!hasNowPlayingItem) {
      return;
    }

    switch (service) {
      case "apple":
        if (music.isPlaying) {
          music.pause();
        } else {
          music.play();
        }
        break;
      case "spotify":
        spotifyPlayer?.togglePlay();
        break;
      case "youtube":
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
        break;
      default:
        throw new Error("Unable to toggle play/pause: no service specified");
    }
  }, [
    hasNowPlayingItem,
    music,
    playbackInfo.isPlaying,
    sendYoutubeCommand,
    service,
    spotifyPlayer,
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
      switch (service) {
        case "apple":
          if (music.nowPlayingItem) {
            await music.skipToNextItem();
          }
          break;
        case "spotify":
          await spotifyPlayer?.nextTrack();
          break;
        case "youtube": {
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
          break;
        }
        default:
          throw new Error("Unable to skip next: no service specified");
      }
    } finally {
      setPlaybackInfo((prevState) => ({
        ...prevState,
        isLoading: false,
      }));
    }
  }, [music, nowPlayingItem, repeatMode, service, spotifyPlayer]);

  const skipPrevious = useCallback(async () => {
    if (!nowPlayingItem) {
      return;
    }

    setPlaybackInfo((prevState) => ({
      ...prevState,
      isLoading: true,
    }));

    try {
      switch (service) {
        case "apple":
          if (music.nowPlayingItem) {
            await music.skipToPreviousItem();
          }
          break;
        case "spotify":
          await spotifyPlayer?.previousTrack();
          break;
        case "youtube": {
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
          break;
        }
        default:
          throw new Error("Unable to skip previous: no service specified");
      }
    } finally {
      setPlaybackInfo((prevState) => ({
        ...prevState,
        isLoading: false,
      }));
    }
  }, [music, nowPlayingItem, service, spotifyPlayer]);

  const updateNowPlayingItem = useCallback(async () => {
    let mediaItem: MediaApi.MediaItem | undefined;

    if (service === "apple" && music.nowPlayingItem) {
      mediaItem = ConversionUtils.convertAppleMediaItem(music.nowPlayingItem);
    } else if (service === "spotify") {
      const state = await spotifyPlayer?.getCurrentState();

      if (state) {
        mediaItem = ConversionUtils.convertSpotifyMediaItem(state);
      }
    } else if (service === "youtube") {
      mediaItem = nowPlayingItem;
    }

    setNowPlayingItem(mediaItem);
  }, [music, nowPlayingItem, service, spotifyPlayer]);

  const handleApplePlaybackStateChange = useCallback(
    ({ state }: { state: MusicKit.PlaybackStates }) => {
      let isLoading = false;
      let isPlaying = false;
      let isPaused = false;

      switch (state) {
        case MusicKit.PlaybackStates.playing:
          isPlaying = true;
          break;
        case MusicKit.PlaybackStates.paused:
          isPaused = true;
          break;
        case MusicKit.PlaybackStates.loading:
        case MusicKit.PlaybackStates.waiting:
        case MusicKit.PlaybackStates.stalled:
          isLoading = true;
          break;
      }

      setPlaybackInfo((prevState) => ({
        ...prevState,
        isPlaying,
        isPaused,
        isLoading,
      }));

      updateNowPlayingItem();
    },
    [updateNowPlayingItem]
  );

  const handleSpotifyPlaybackStateChange = useCallback(
    (state?: Spotify.PlaybackState) => {
      if (!state) {
        return;
      }

      setPlaybackInfo((prevState) => ({
        ...prevState,
        isPlaying: !state.paused,
        isPaused: state.paused,
        isLoading: false,
      }));

      updateNowPlayingItem();
    },
    [updateNowPlayingItem]
  );

  const updatePlaybackInfo = useCallback(async () => {
    if (service === "apple") {
      setPlaybackInfo((prevState) => ({
        ...prevState,
        currentTime: music.currentPlaybackTime,
        timeRemaining: music.currentPlaybackTimeRemaining,
        percent: music.currentPlaybackProgress * 100,
        duration: music.currentPlaybackDuration,
      }));
    } else if (service === "spotify") {
      const { position, duration } =
        (await spotifyPlayer?.getCurrentState()) ?? {};
      const currentTime = (position ?? 0) / 1000;
      const maxTime = (duration ?? 0) / 1000;
      const timeRemaining = maxTime - currentTime;
      const percent =
        maxTime > 0 ? Math.round((currentTime / maxTime) * 100) : 0;

      setPlaybackInfo((prevState) => ({
        ...prevState,
        currentTime,
        timeRemaining,
        percent,
        duration: maxTime,
      }));
    } else if (service === "youtube" && nowPlayingItem) {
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
    }
  }, [music, nowPlayingItem, playbackInfo, service, spotifyPlayer]);

  const seekToTime = useCallback(
    async (time: number) => {
      if (service === "apple") {
        await music.seekToTime(time);
      } else if (service === "spotify") {
        // Seek to time (in ms)
        await spotifyPlayer?.seek(time * 1000);
      } else if (service === "youtube") {
        sendYoutubeCommand("seekTo", [time, true]);
        youtubeStartedAt.current = Date.now();
        setPlaybackInfo((state) => ({
          ...state,
          currentTime: time,
          timeRemaining: Math.max(state.duration - time, 0),
          percent: state.duration > 0 ? (time / state.duration) * 100 : 0,
        }));
      }

      if (service !== "youtube") {
        updatePlaybackInfo();
      }
    },
    [music, sendYoutubeCommand, service, spotifyPlayer, updatePlaybackInfo]
  );

  const handleChangeVolume = useCallback(
    (newVolume: number) => {
      if (isSpotifyAuthorized) {
        spotifyPlayer?.setVolume(newVolume);
      }

      if (isAppleAuthorized) {
        music.volume = newVolume;
      }

      if (service === "youtube") {
        sendYoutubeCommand("setVolume", [Math.round(newVolume * 100)]);
      }

      localStorage.setItem(VOLUME_KEY, `${newVolume}`);

      setVolume(newVolume);
    },
    [
      isAppleAuthorized,
      isSpotifyAuthorized,
      music,
      sendYoutubeCommand,
      service,
      spotifyPlayer,
    ]
  );

  const reset = useCallback(() => {
    // Stop any current playback
    if (service === "apple") {
      music.stop();
    } else if (service === "spotify") {
      spotifyPlayer?.pause();
    } else if (service === "youtube") {
      sendYoutubeCommand("stopVideo");
      youtubeQueue.current = [];
      youtubeQueuePosition.current = 0;
      youtubeStartedAt.current = undefined;
    }

    // Reset all state
    setNowPlayingItem(undefined);
    setPlaybackInfo(defaultPlaybackInfoState);
  }, [music, sendYoutubeCommand, service, spotifyPlayer]);

  const handleSetShuffleMode = useCallback(
    async (mode: ShuffleMode) => {
      updateShuffleModeSetting(mode);

      if (service === "apple") {
        music.shuffleMode =
          mode === "off"
            ? MusicKit.PlayerShuffleMode.off
            : MusicKit.PlayerShuffleMode.songs;
      } else if (service === "spotify") {
        const enabled = mode !== "off";
        await updateSpotifyPlayerState(
          `shuffle?state=${enabled}&device_id=${deviceId}`
        );
      } else if (service === "youtube" && mode !== "off") {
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
    [
      service,
      music,
      deviceId,
      updateShuffleModeSetting,
      updateSpotifyPlayerState,
    ]
  );

  const handleSetRepeatMode = useCallback(
    async (mode: RepeatMode) => {
      updateRepeatModeSetting(mode);

      if (service === "apple") {
        const modeMap = {
          off: MusicKit.PlayerRepeatMode.none,
          one: MusicKit.PlayerRepeatMode.one,
          all: MusicKit.PlayerRepeatMode.all,
        } as const;
        music.repeatMode = modeMap[mode];
      } else if (service === "spotify") {
        const stateMap = { off: "off", one: "track", all: "context" } as const;
        await updateSpotifyPlayerState(
          `repeat?state=${stateMap[mode]}&device_id=${deviceId}`
        );
      }
    },
    [
      service,
      music,
      deviceId,
      updateRepeatModeSetting,
      updateSpotifyPlayerState,
    ]
  );

  const { triggerHaptics } = useHapticFeedback();

  const handlePlayPauseClick = useCallback(() => {
    triggerHaptics();
    togglePlayPause();
  }, [togglePlayPause, triggerHaptics]);

  const handleSkipNext = useCallback(() => {
    triggerHaptics();
    skipNext();
  }, [skipNext, triggerHaptics]);

  const handleSkipPrevious = useCallback(() => {
    triggerHaptics();
    skipPrevious();
  }, [skipPrevious, triggerHaptics]);

  useEventListener<IpodEvent>("playpauseclick", handlePlayPauseClick);
  useEventListener<IpodEvent>("forwardclick", handleSkipNext);
  useEventListener<IpodEvent>("backwardclick", handleSkipPrevious);

  // Apple playback event listeners
  useMKEventListener("playbackStateDidChange", handleApplePlaybackStateChange);
  useMKEventListener("queuePositionDidChange", updateNowPlayingItem);

  useEffect(() => {
    if (isSpotifyAuthorized && spotifyPlayer) {
      spotifyPlayer.addListener(
        "player_state_changed",
        handleSpotifyPlaybackStateChange
      );

      return () =>
        spotifyPlayer.removeListener(
          "player_state_changed",
          handleSpotifyPlaybackStateChange
        );
    }
  }, [handleSpotifyPlaybackStateChange, isSpotifyAuthorized, spotifyPlayer]);

  // Initialize volume when a streaming service is authorized
  useEffect(() => {
    if (isAppleAuthorized || isSpotifyAuthorized || isYoutubeAuthorized) {
      const savedVolume = parseFloat(localStorage.getItem(VOLUME_KEY) ?? "0.5");
      handleChangeVolume(savedVolume);
    }
  }, [
    handleChangeVolume,
    isAppleAuthorized,
    isSpotifyAuthorized,
    isYoutubeAuthorized,
  ]);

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
