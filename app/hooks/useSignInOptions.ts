import { useMemo } from "react";

import { SelectableListOption } from "@/components/SelectableList";
import { getConditionalOption } from "@/components/SelectableList";
import {
  useMusicKit,
  useSettings,
  useSpotifySDK,
  useYoutubeMusic,
} from "@/hooks";

const useSignInOptions = (): SelectableListOption[] | null => {
  const { isAuthorized, isOffline } = useSettings();
  const { signIn: signInWithApple, isConfigured: isMkConfigured } =
    useMusicKit();
  const { signIn: signInWithSpotify } = useSpotifySDK();
  const { signIn: signInWithYoutube } = useYoutubeMusic();

  return useMemo(() => {
    if (isAuthorized || isOffline) return null;

    return [
      ...getConditionalOption(isMkConfigured, {
        type: "action",
        label: "Apple Music",
        onSelect: signInWithApple,
      }),
      {
        type: "popup",
        label: "Spotify",
        title: "Premium Account Required",
        description:
          "Spotify requires a Premium account to play music on the web.",
        defaultSelectedIndex: 1,
        listOptions: [
          {
            type: "action",
            label: "Cancel",
            onSelect: () => {},
          },
          {
            type: "action",
            label: "Continue",
            onSelect: signInWithSpotify,
          },
        ],
      },
      {
        type: "action",
        label: "YouTube Music",
        onSelect: () => void signInWithYoutube(),
      },
    ];
  }, [
    isAuthorized,
    isOffline,
    isMkConfigured,
    signInWithApple,
    signInWithSpotify,
    signInWithYoutube,
  ]);
};

export default useSignInOptions;
