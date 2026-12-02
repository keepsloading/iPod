"use client";
import { memo, useEffect, useState } from "react";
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

  return (
    <QueryClientProvider client={queryClient}>
      <GlobalStyles />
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
