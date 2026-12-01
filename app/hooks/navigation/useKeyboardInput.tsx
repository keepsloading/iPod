import { useCallback, useRef } from "react";

import { useViewContext } from "@/hooks";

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
  onEnterPress = () => {},
  onChange = () => {},
}: Props = {}): KeyboardInputHook => {
  const { showKeyboard: showKeyboardView } = useViewContext();
  const valueRef = useRef(initialValue);
  const onEnterPressRef = useRef(onEnterPress);
  const onChangeRef = useRef(onChange);
  onEnterPressRef.current = onEnterPress;
  onChangeRef.current = onChange;

  const showKeyboard = useCallback(() => {
    showKeyboardView({
      id: "keyboard",
      targetViewId: viewId,
      initialValue: valueRef.current,
      onChange: (nextValue) => {
        valueRef.current = nextValue;
        onChangeRef.current(nextValue);
      },
      onEnterPress: (nextValue) => onEnterPressRef.current(nextValue),
    });
  }, [showKeyboardView, viewId]);

  // Text entry now belongs to the keyboard overlay's focused input. This avoids
  // global key events competing with the clickwheel and form submission.

  return {
    value: valueRef.current,
    showKeyboard,
  };
};

export default useKeyboardInput;
