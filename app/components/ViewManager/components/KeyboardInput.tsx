import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { popInAnimation } from "@/animation";
import { SelectableListOption } from "@/components";
import { motion } from "motion/react";
import {
  useMenuHideView,
  useOptionSelect,
  useScrollHandler,
  useScrollIntoView,
  useSettings,
  useViewContext,
} from "@/hooks";
import { KeyboardInstance } from "@/providers/ViewContextProvider";
import styled, { css } from "styled-components";
import { playClickSound } from "@/utils/clickSound";

interface RootContainerProps {
  index: number;
}

/** Responsible for putting the view at the proper z-index. */
export const RootContainer = styled(motion.div)<RootContainerProps>`
  z-index: ${(props) => props.index};
  position: absolute;
  bottom: 12px;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
`;

interface ContentTransitionContainerProps {
  $isHidden: boolean;
}

/** Slides the view in from the bottom if it is at the top of the stack. */
const ContentTransitionContainer = styled.div<ContentTransitionContainerProps>`
  position: relative;
  width: 95%;
  padding: 12px 8px;
  background: linear-gradient(
    180deg,
    #ffffff 0%,
    #a9a9a9 9.7%,
    #232323 50.24%,
    #181d1b 89.58%
  );
  box-shadow: 0px 4px 5px rgba(0, 0, 0, 0.39);
  border-radius: 8px;
  color: white;
`;

const NativeInputRow = styled.form`
  display: flex;
  margin-bottom: 8px;
`;

const NativeInput = styled.input`
  width: 100%;
  min-width: 0;
  padding: 6px 8px;
  font-size: 14px;
  color: white;
  background: rgba(0, 0, 0, 0.65);
  border: 1px solid #555;
  border-radius: 4px;
  outline: none;

  &::placeholder {
    color: rgba(255, 255, 255, 0.55);
  }

  &:focus {
    border-color: #258af9;
  }
`;

const HiddenSubmitButton = styled.button`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
`;

const OptionsContainer = styled.div`
  display: flex;
  background: linear-gradient(180deg, #000000 0%, rgba(102, 102, 102, 0) 100%);
  border: 1px solid #454545;
  box-sizing: border-box;
  box-shadow: inset 0px 0px 3px #000000;
  border-radius: 4px;
  overflow: hidden;
`;

const OptionText = styled.span`
  margin: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  font-size: 16px;
  border-radius: 8px;
`;

const OptionContainer = styled.button<{ $highlighted: boolean }>`
  box-sizing: border-box;
  flex: 0 0 20px;
  width: 20px;
  height: 28px;
  margin: 0;
  padding: 0;
  border: 0;
  color: inherit;
  font: inherit;
  cursor: pointer;
  text-align: center;
  background: transparent;

  ${({ $highlighted }) =>
    $highlighted &&
    css`
      background: linear-gradient(180deg, #8aebf7 0%, #258af9 100%);
      border-radius: 4px;
    `};
`;

const keyboardOptions = [
  { key: "Enter", label: "✓" },
  { key: "delete", label: "⌫" },
  { key: " ", label: "␣" },
  { key: "a", label: "A" },
  { key: "b", label: "B" },
  { key: "c", label: "C" },
  { key: "d", label: "D" },
  { key: "e", label: "E" },
  { key: "f", label: "F" },
  { key: "g", label: "G" },
  { key: "h", label: "H" },
  { key: "i", label: "I" },
  { key: "j", label: "J" },
  { key: "k", label: "K" },
  { key: "l", label: "L" },
  { key: "m", label: "M" },
  { key: "n", label: "N" },
  { key: "o", label: "O" },
  { key: "p", label: "P" },
  { key: "q", label: "Q" },
  { key: "r", label: "R" },
  { key: "s", label: "S" },
  { key: "t", label: "T" },
  { key: "u", label: "U" },
  { key: "v", label: "V" },
  { key: "w", label: "W" },
  { key: "x", label: "X" },
  { key: "y", label: "Y" },
  { key: "z", label: "Z" },
  { key: "1", label: "1" },
  { key: "2", label: "2" },
  { key: "3", label: "3" },
  { key: "4", label: "4" },
  { key: "5", label: "5" },
  { key: "6", label: "6" },
  { key: "7", label: "7" },
  { key: "8", label: "8" },
  { key: "9", label: "9" },
  { key: "0", label: "0" },
];

interface Props {
  viewStack: KeyboardInstance[];
  index: number;
  isHidden: boolean;
}

const KeyboardInput = ({ viewStack, index, isHidden }: Props) => {
  const viewOptions = viewStack[index];
  useMenuHideView(viewOptions.id);
  const { clickSoundEnabled } = useSettings();
  const { hideView } = useViewContext();
  const [text, setText] = useState(viewOptions.initialValue ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const lastEnterSoundAtRef = useRef(0);
  const lastSubmitAtRef = useRef(0);

  const triggerClickSound = useCallback(() => {
    if (clickSoundEnabled) playClickSound();
  }, [clickSoundEnabled]);

  const triggerEnterSound = useCallback(() => {
    const now = Date.now();
    if (now - lastEnterSoundAtRef.current < 100) return;
    lastEnterSoundAtRef.current = now;
    triggerClickSound();
  }, [triggerClickSound]);

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  const updateText = useCallback(
    (value: string) => {
      setText(value);
      viewOptions.onChange?.(value);
    },
    [viewOptions]
  );

  const submitText = useCallback(() => {
    const now = Date.now();
    // Android can emit both Enter keydown and form submit for one action.
    // Deduplicate that paired event without blocking a quick retry.
    if (now - lastSubmitAtRef.current < 50) return;
    lastSubmitAtRef.current = now;
    const value = inputRef.current?.value ?? text;
    viewOptions.onEnterPress?.(value);
    hideView("keyboard");
  }, [hideView, text, viewOptions]);

  const handleSelect = useCallback(
    (key: string) => {
      if (key === "Enter") {
        triggerEnterSound();
        submitText();
        return;
      }

      const next =
        key === "delete"
          ? text.slice(0, -1)
          : key === " "
            ? `${text} `
            : `${text}${key}`;
      updateText(next);
    },
    [submitText, text, triggerEnterSound, updateText]
  );

  const handleNativeChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const next = event.target.value;
      updateText(next);
      triggerClickSound();
    },
    [triggerClickSound, updateText]
  );

  const handleNativeSubmit = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      triggerEnterSound();
      submitText();
    },
    [submitText, triggerEnterSound]
  );

  useEffect(() => {
    if (isHidden) return;

    const handleOverlayEnter = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.isComposing) return;
      if (event.target === inputRef.current) return;

      // The focused virtual key can otherwise consume Enter instead of the
      // search prompt. Catch it at the active overlay before clickwheel routing.
      event.preventDefault();
      event.stopPropagation();
      triggerEnterSound();
      submitText();
    };

    window.addEventListener("keydown", handleOverlayEnter, true);
    return () =>
      window.removeEventListener("keydown", handleOverlayEnter, true);
  }, [isHidden, submitText, triggerEnterSound]);

  const listOptions: SelectableListOption[] = useMemo(() => {
    return keyboardOptions.map((option) => ({
      type: "action",
      label: option.label,
      onSelect: () => handleSelect(option.key),
    }));
  }, [handleSelect]);

  const [scrollIndex] = useScrollHandler(viewOptions.id, listOptions);

  useOptionSelect({
    id: viewOptions.id,
    options: listOptions,
    index: scrollIndex,
  });

  const containerRef = useScrollIntoView({
    activeIndex: scrollIndex,
    itemCount: listOptions.length,
  });

  return (
    <RootContainer
      data-view-id={viewOptions.id}
      index={index}
      {...popInAnimation}
    >
      <ContentTransitionContainer $isHidden={isHidden}>
        <NativeInputRow onSubmit={handleNativeSubmit}>
          <NativeInput
            ref={inputRef}
            type="search"
            value={text}
            onChange={handleNativeChange}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.stopPropagation();
                triggerEnterSound();
                submitText();
              }
            }}
            placeholder="Type & press Enter, or use ClickWheel"
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="none"
          />
          <HiddenSubmitButton
            type="submit"
            tabIndex={-1}
            aria-label="Submit search"
          >
            Search
          </HiddenSubmitButton>
        </NativeInputRow>
        <OptionsContainer ref={containerRef}>
          {keyboardOptions.map((option, i) => (
            <OptionContainer
              key={`keyboard-option-${option.key}`}
              type="button"
              tabIndex={-1}
              aria-label={
                option.key === "Enter"
                  ? "Enter"
                  : option.key === "delete"
                    ? "Backspace"
                    : option.key === " "
                      ? "Space"
                      : option.label
              }
              $highlighted={scrollIndex === i}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                triggerClickSound();
                handleSelect(option.key);
                if (option.key !== "Enter") inputRef.current?.focus();
              }}
            >
              <OptionText>
                {option.key === "delete" ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    width="16"
                    height="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M7 4.5h10v11H7l-4-5.5 4-5.5Z" />
                    <path d="m10 7.5 4 4m0-4-4 4" />
                  </svg>
                ) : (
                  option.label
                )}
              </OptionText>
            </OptionContainer>
          ))}
        </OptionsContainer>
      </ContentTransitionContainer>
    </RootContainer>
  );
};

export default KeyboardInput;
