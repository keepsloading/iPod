"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { getServiceDisplayName } from "@/utils/service";
import { useSettings } from "@/hooks/utils/useSettings";
import { useViewContext } from "@/hooks/navigation/useViewContext";
import { API_URL } from "@/utils/constants/api";

interface DeviceAuthorization {
  userCode: string;
  verificationUrl: string;
  interval: number;
  expiresIn: number;
}

interface YouTubeMusicState {
  isAuthorized: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const YouTubeMusicContext = createContext<YouTubeMusicState | undefined>(
  undefined
);

const readError = async (response: Response) => {
  const body = await response.json().catch(() => undefined);
  return typeof body?.error === "string" ? body.error : response.statusText;
};

export async function fetchYoutubeMusic<T>(
  action: string,
  params: Record<string, string> = {}
): Promise<T> {
  const query = new URLSearchParams({ action, ...params });
  const response = await fetch(`${API_URL}/youtube-music?${query}`, {
    credentials: "same-origin",
  });
  if (!response.ok) {
    throw new Error(await readError(response));
  }
  return response.json() as Promise<T>;
}

export const YouTubeMusicProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const {
    isYoutubeAuthorized,
    isAppleAuthorized,
    isSpotifyAuthorized,
    setIsYoutubeAuthorized,
    setService,
  } = useSettings();
  const { hideView, showPopup } = useViewContext();
  const [authorization, setAuthorization] = useState<
    DeviceAuthorization | undefined
  >();
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelSignIn = useCallback(async () => {
    if (pollTimer.current) clearTimeout(pollTimer.current);
    setAuthorization(undefined);
    await fetch(`${API_URL}/youtube-music?action=logout`, {
      method: "POST",
      credentials: "same-origin",
    });
  }, []);

  const signIn = useCallback(async () => {
    if (isYoutubeAuthorized) {
      setService("youtube");
      return;
    }

    const configResponse = await fetch(
      `${API_URL}/youtube-music?action=oauth-config`,
      { credentials: "same-origin" }
    ).catch(() => undefined);
    const config = (await configResponse?.json().catch(() => undefined)) as
      | { configured?: boolean }
      | undefined;

    if (config?.configured) {
      window.location.assign(`${API_URL}/youtube-music?action=oauth-login`);
      return;
    }

    const response = await fetch(`${API_URL}/youtube-music?action=login`, {
      method: "POST",
      credentials: "same-origin",
    });
    if (!response.ok) {
      throw new Error(await readError(response));
    }

    const device = (await response.json()) as DeviceAuthorization;
    setAuthorization(device);
    showPopup({
      title: "Connect YouTube Music",
      description: `Code: ${device.userCode}\nOpen ${device.verificationUrl} and enter the code to sign in.`,
      listOptions: [
        {
          type: "link",
          label: "Verify",
          url: device.verificationUrl,
        },
        {
          type: "action",
          label: "Cancel",
          onSelect: () => {
            void cancelSignIn();
            hideView();
          },
        },
      ],
    });
  }, [cancelSignIn, hideView, isYoutubeAuthorized, setService, showPopup]);

  const signOut = useCallback(async () => {
    if (pollTimer.current) clearTimeout(pollTimer.current);
    setAuthorization(undefined);
    const response = await fetch(`${API_URL}/youtube-music?action=logout`, {
      method: "POST",
      credentials: "same-origin",
    });
    setIsYoutubeAuthorized(false);
    if (isAppleAuthorized) {
      setService("apple");
    } else if (isSpotifyAuthorized) {
      setService("spotify");
    } else {
      setService(undefined);
    }
    if (!response.ok) {
      throw new Error(await readError(response));
    }
  }, [
    isAppleAuthorized,
    isSpotifyAuthorized,
    setIsYoutubeAuthorized,
    setService,
  ]);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/youtube-music?action=status`, {
      credentials: "same-origin",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(await readError(response));
        return response.json() as Promise<{ authorized: boolean }>;
      })
      .then(({ authorized }) => {
        if (active) {
          setIsYoutubeAuthorized(authorized);
          if (authorized) setService("youtube");
        }
      })
      .catch((error: unknown) => {
        console.error("[youtube-music] Could not check authorization:", error);
      });
    return () => {
      active = false;
    };
  }, [setIsYoutubeAuthorized, setService]);

  useEffect(() => {
    if (!authorization) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const expiresAt = Date.now() + authorization.expiresIn * 1000;

    const poll = async () => {
      if (!active) return;
      if (Date.now() >= expiresAt) {
        setAuthorization(undefined);
        showPopup({
          title: "Authorization expired",
          description:
            "Start the YouTube Music sign-in again to get a new code.",
        });
        return;
      }

      try {
        const response = await fetch(`${API_URL}/youtube-music?action=poll`, {
          method: "POST",
          credentials: "same-origin",
        });
        if (response.status === 202) {
          timer = setTimeout(poll, authorization.interval * 1000);
          pollTimer.current = timer;
          return;
        }
        if (!response.ok) {
          throw new Error(await readError(response));
        }
        if (!active) return;
        setAuthorization(undefined);
        setIsYoutubeAuthorized(true);
        setService("youtube");
        hideView();
        showPopup({
          title: "Connected",
          description: `YouTube Music is connected. You can disconnect it in Settings > Sign out > ${getServiceDisplayName("youtube")}.`,
        });
      } catch (error) {
        if (!active) return;
        console.error("[youtube-music] Authorization polling failed:", error);
        setAuthorization(undefined);
        showPopup({
          title: "Unable to connect",
          description:
            error instanceof Error
              ? error.message
              : "Google authorization failed.",
        });
      }
    };

    timer = setTimeout(poll, authorization.interval * 1000);
    pollTimer.current = timer;
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [authorization, hideView, setIsYoutubeAuthorized, setService, showPopup]);

  return (
    <YouTubeMusicContext.Provider
      value={{ isAuthorized: isYoutubeAuthorized, signIn, signOut }}
    >
      {children}
    </YouTubeMusicContext.Provider>
  );
};

export const useYoutubeMusic = () => {
  const context = useContext(YouTubeMusicContext);
  if (!context) {
    throw new Error("useYoutubeMusic must be used within YouTubeMusicProvider");
  }
  return context;
};
