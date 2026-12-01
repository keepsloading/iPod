import { createContext, useEffect, useState } from "react";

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

export const ipodHistorySync = {
  pushedDepth: 0,
  ignoringPopCount: 0,
  push() {
    if (typeof window === "undefined") return;
    this.pushedDepth += 1;
    const base = window.location.pathname + window.location.search;
    window.history.pushState(
      { ipodDepth: this.pushedDepth },
      "",
      `${base}#v=${this.pushedDepth}`
    );
  },
  pop(count = 1) {
    if (typeof window === "undefined" || this.pushedDepth <= 0 || count <= 0) {
      return;
    }
    const steps = Math.min(count, this.pushedDepth);
    this.pushedDepth -= steps;
    this.ignoringPopCount += 1;
    window.history.go(-steps);
  },
};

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

  useEffect(() => {
    ipodHistorySync.pushedDepth = 0;
    ipodHistorySync.ignoringPopCount = 0;

    const handlePopState = () => {
      if (ipodHistorySync.ignoringPopCount > 0) {
        ipodHistorySync.ignoringPopCount -= 1;
        return;
      }

      if (ipodHistorySync.pushedDepth > 0) {
        ipodHistorySync.pushedDepth -= 1;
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
