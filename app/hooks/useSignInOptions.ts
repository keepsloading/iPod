import { useMemo } from "react";

import { SelectableListOption } from "@/components/SelectableList";
import { useSettings, useYoutubeMusic } from "@/hooks";

const useSignInOptions = (): SelectableListOption[] | null => {
  const { isAuthorized, isOffline } = useSettings();
  const { signIn: signInWithYoutube } = useYoutubeMusic();

  return useMemo(() => {
    if (isAuthorized || isOffline) return null;

    return [
      {
        type: "action",
        label: "YouTube Music",
        onSelect: () => void signInWithYoutube(),
      },
    ];
  }, [isAuthorized, isOffline, signInWithYoutube]);
};

export default useSignInOptions;
