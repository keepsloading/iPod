"use client";
import { memo, useCallback, useEffect, useState } from "react";
import {
  AudioPlayerProvider,
  SettingsContext,
  SettingsProvider,
  YouTubeMusicProvider,
} from "@/hooks";
import { ClickWheel, ViewManager } from "@/components";
import {
  ScreenContainer,
  ClickWheelContainer,
  FullscreenButton,
  MouseControlButton,
  Shell,
  Sticker,
  Sticker2,
  Sticker3,
} from "@/components/Ipod/Styled";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ViewContextProvider from "@/providers/ViewContextProvider";
import { GlobalStyles } from "@/components/Ipod/GlobalStyles";

const Ipod = () => {
  const [queryClient] = useState(() => new QueryClient());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mouseControlEnabled, setMouseControlEnabled] = useState(false);

  useEffect(() => {
    if (!mouseControlEnabled) return;

    const disableMouseControl = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMouseControlEnabled(false);
      }
    };

    window.addEventListener("keydown", disableMouseControl);
    return () => window.removeEventListener("keydown", disableMouseControl);
  }, [mouseControlEnabled]);

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === "undefined") return;
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore if browser blocks fullscreen
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <GlobalStyles />
      <FullscreenButton
        type="button"
        $isFullscreen={isFullscreen}
        onClick={() => void toggleFullscreen()}
        aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
      >
        {isFullscreen ? (
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
          </svg>
        )}
      </FullscreenButton>
      <MouseControlButton
        type="button"
        $active={mouseControlEnabled}
        aria-label={
          mouseControlEnabled
            ? "Disable mouse hover control"
            : "Enable mouse hover control"
        }
        aria-pressed={mouseControlEnabled}
        title={
          mouseControlEnabled
            ? "Mouse control on · Esc to turn off"
            : "Mouse control off · Click to turn on"
        }
        onClick={() => setMouseControlEnabled((enabled) => !enabled)}
      >
        <svg
          viewBox="0 0 24 24"
          width="19"
          height="19"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 3v18l5-5 3 6 3-1.5-3-6 7-.5L5 3Z" />
        </svg>
      </MouseControlButton>
      <SettingsProvider>
        <ViewContextProvider>
          <YouTubeMusicProvider>
            <AudioPlayerProvider>
              <SettingsContext.Consumer>
                {([{ deviceTheme }]) => (
                  <Shell $deviceTheme={deviceTheme}>
                    <Sticker $deviceTheme={deviceTheme} />
                    <Sticker2 $deviceTheme={deviceTheme} />
                    <Sticker3 $deviceTheme={deviceTheme} />
                    <ScreenContainer>
                      <ViewManager />
                    </ScreenContainer>
                    <ClickWheelContainer>
                      <ClickWheel mouseControlEnabled={mouseControlEnabled} />
                    </ClickWheelContainer>
                  </Shell>
                )}
              </SettingsContext.Consumer>
            </AudioPlayerProvider>
          </YouTubeMusicProvider>
        </ViewContextProvider>
      </SettingsProvider>
    </QueryClientProvider>
  );
};

export default memo(Ipod);
