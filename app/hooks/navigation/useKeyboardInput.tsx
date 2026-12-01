import { useCallback, useRef, useState } from "react";

import { useViewContext } from "@/hooks";
import { useEventListener } from "@/hooks/utils";

export const IPOD_KEYBOARD_EVENT = "ipod-keyboard-input";

interface KeyboardInputHook {
  value: string;
  showKeyboard: () => void;
}

interface Props {
  viewId?: string;
  initialValue?: string;
  /** By default, we only allow dispatching of keypresses by the keyboard.
   * This can be overridden by setting `readOnly` to false. */
  readOnly?: boolean;
  onEnterPress?: (currentValue: string) => void;
  onChange?: (value: string) => void;
}

const useKeyboardInput = ({
  viewId,
  initialValue = "",
  readOnly = true,
  onEnterPress = () => {},
  onChange = () => {},
}: Props = {}): KeyboardInputHook => {
  const { showKeyboard: showKeyboardView, hideView } = useViewContext();
  const [value, setValue] = useState(initialValue);
  const valueRef = useRef(initialValue);

  const showKeyboard = useCallback(() => {
    showKeyboardView({
      id: "keyboard",
      targetViewId: viewId,
      initialValue: valueRef.current,
    });
  }, [showKeyboardView, viewId]);

  useEventListener(IPOD_KEYBOARD_EVENT, (event: CustomEvent) => {
    const detail = event?.detail;
    if (!detail || typeof detail !== "object") return;

    const targetViewId = (detail as { targetViewId?: string }).targetViewId;
    if (viewId && targetViewId !== viewId) return;

    const { key, value: nextValue } = detail as {
      key?: string;
      value?: string;
    };

    if (key === "Enter") {
      onEnterPress(valueRef.current);
      hideView("keyboard");
      return;
    }

    if (typeof nextValue === "string") {
      valueRef.current = nextValue;
      setValue(nextValue);
      onChange(nextValue);
      return;
    }

    setValue((prevValue) => {
      let newValue = prevValue;

      if (key === "Backspace" || key === "delete") {
        newValue = prevValue.slice(0, -1);
      } else if (key === " ") {
        newValue = `${prevValue} `;
      } else if (typeof key === "string") {
        newValue = `${prevValue}${key}`;
      }

      valueRef.current = newValue;
      onChange(newValue);
      return newValue;
    });
  });

  const handleKeypress = useCallback(
    ({ key }: KeyboardEvent) => {
      if (readOnly) {
        return;
      }

      window.dispatchEvent(
        new CustomEvent(IPOD_KEYBOARD_EVENT, {
          detail: { key },
        })
      );
    },
    [readOnly]
  );

  const handleKeydown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Backspace") {
        handleKeypress(event);
      }
    },
    [handleKeypress]
  );

  useEventListener("keypress", handleKeypress);
  useEventListener("keydown", handleKeydown);

  return {
    value,
    showKeyboard,
  };
};

export default useKeyboardInput;
