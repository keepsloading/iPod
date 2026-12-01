import { createContext, useEffect, useRef, useState } from "react";

import { SelectableListOption } from "@/components/SelectableList";
import { SplitScreenPreview } from "@/components/previews";
import { ViewId, ViewProps, VIEW_REGISTRY } from "@/components/views/registry";

export const generatePopupId = () => `popup-${crypto.randomUUID()}`;
export const generateActionSheetId = () =>
  `action-sheet-${crypto.randomUUID()}`;

/**
 * Screen view instance - references a view in the registry
 */
export type ScreenViewInstance<TViewId extends ViewId = ViewId> = {
  type: "screen";
  id: TViewId;
  props?: ViewProps[TViewId];
  headerTitle?: string;
  onClose?: (..._args: any[]) => void;
  styles?: Record<string, any>;
};

/**
 * Action sheet instance - dynamic overlay with list options
 */
export type ActionSheetInstance = {
  type: "actionSheet";
  id: string;
  listOptions: SelectableListOption[];
  headerTitle?: string;
  onClose?: (..._args: any[]) => void;
};

/**
 * Popup instance - dynamic overlay with title, description, and options
 */
export type PopupInstance = {
  type: "popup";
  id: string;
  title: string;
  description?: string;
  listOptions?: SelectableListOption[];
  defaultSelectedIndex?: number;
  onClose?: (..._args: any[]) => void;
};

/**
 * Keyboard instance - text input overlay
 */
export type KeyboardInstance = {
  type: "keyboard";
  id: "keyboard";
  initialValue?: string;
  onClose?: (..._args: any[]) => void;
};

/**
 * CoverFlow instance - special album browsing view
 */
export type CoverFlowInstance = {
  type: "coverFlow";
  id: string;
  onClose?: (..._args: any[]) => void;
};

/**
 * Union of all possible view instances
 */
export type ViewInstance =
  | ScreenViewInstance
  | ActionSheetInstance
  | PopupInstance
  | KeyboardInstance
  | CoverFlowInstance;

interface ViewContextState {
  viewStack: ViewInstance[];
  headerTitle?: string;
  preview: SplitScreenPreview;
}

type ViewContextStateType = [
  ViewContextState,
  React.Dispatch<React.SetStateAction<ViewContextState>>,
];

export const ViewContext = createContext<ViewContextStateType>([
  {
    viewStack: [],
    headerTitle: "iPod",
    preview: SplitScreenPreview.Music,
  },
  () => {},
]);

interface Props {
  children: React.ReactNode;
}

const getHeaderTitleForView = (view?: ViewInstance): string | undefined => {
  if (!view) return undefined;
  if (view.type === "screen") {
    const config = VIEW_REGISTRY[view.id];
    return view.headerTitle ?? config?.title ?? view.id;
  }
  if (view.type === "actionSheet") {
    return view.headerTitle;
  }
  return undefined;
};

const ViewContextProvider = ({ children }: Props) => {
  const baseView: ScreenViewInstance<"home"> = {
    type: "screen",
    id: "home",
  };

  const viewStack: ViewInstance[] = [baseView];
  const [viewContextState, setViewContextState] = useState<ViewContextState>({
    viewStack,
    headerTitle: VIEW_REGISTRY.home.title,
    preview: SplitScreenPreview.Music,
  });

  const pushedDepthRef = useRef(0);
  const ignoringPopCountRef = useRef(0);

  // Sync browser history with viewStack depth so Android back button navigates back inside the app
  useEffect(() => {
    const depth = Math.max(0, viewContextState.viewStack.length - 1);
    const diff = depth - pushedDepthRef.current;

    if (diff > 0) {
      for (let i = 0; i < diff; i++) {
        pushedDepthRef.current += 1;
        window.history.pushState({ ipodDepth: pushedDepthRef.current }, "");
      }
    } else if (diff < 0) {
      pushedDepthRef.current = depth;
      ignoringPopCountRef.current += 1;
      window.history.go(diff);
    }
  }, [viewContextState.viewStack.length]);

  useEffect(() => {
    const handlePopState = () => {
      if (ignoringPopCountRef.current > 0) {
        ignoringPopCountRef.current -= 1;
        return;
      }

      if (pushedDepthRef.current > 0) {
        pushedDepthRef.current -= 1;
      }

      setViewContextState((prevState) => {
        if (prevState.viewStack.length <= 1) {
          return prevState;
        }
        const nextStack = prevState.viewStack.slice(0, -1);
        const topView = nextStack[nextStack.length - 1];
        return {
          ...prevState,
          viewStack: nextStack,
          headerTitle: getHeaderTitleForView(topView) ?? prevState.headerTitle,
        };
      });
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  return (
    <ViewContext.Provider value={[viewContextState, setViewContextState]}>
      {children}
    </ViewContext.Provider>
  );
};

export default ViewContextProvider;
