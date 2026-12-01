import React, { useCallback, useEffect, useMemo, useRef } from "react";

import styled, { css } from "styled-components";

import FastForwardIcon from "./icons/FastForwardIcon";
import MenuIcon from "./icons/MenuIcon";
import PlayPauseIcon from "./icons/PlayPauseIcon";
import RewindIcon from "./icons/RewindIcon";
import { motion, PanInfo } from "motion/react";
import {
  checkIsPointWithinElement,
  getAngleBetweenPoints,
  getCircularBoundingInfo,
  getScrollDirection,
} from "./helpers";
import { DeviceThemeName, getTheme } from "@/utils/themes";
import { useEventListener, useSettings } from "@/hooks";
import {
  dispatchBackClickEvent,
  dispatchCenterClickEvent,
  dispatchCenterLongClickEvent,
  dispatchForwardClickEvent,
  dispatchKeyboardEvent,
  dispatchMenuClickEvent,
  dispatchMenuLongPressEvent,
  dispatchPlayPauseClickEvent,
  dispatchScrollEvent,
} from "@/utils/events";
import { useLongPressHandler } from "@/hooks/navigation/useLongPressHandler";
import { Screen } from "@/utils/constants";
import {
  ANGLE_OFFSET_THRESHOLD,
  TOUCH_ANGLE_OFFSET_THRESHOLD,
  VELOCITY_TIMEOUT_MS,
} from "./constants";
import { ScrollDirection } from "./sharedTypes";
import { playClickSound, preloadClickSound } from "@/utils/clickSound";

type RootContainerProps = {
  $deviceTheme: DeviceThemeName;
  $mouseControlEnabled: boolean;
  size?: number;
};

const RootContainer = styled(motion.div)<RootContainerProps>`
  display: grid;
  position: relative;
  border-radius: 50%;
  touch-action: none;
  cursor: ${({ $mouseControlEnabled }) =>
    $mouseControlEnabled ? "crosshair" : "default"};
  outline: ${({ $mouseControlEnabled }) =>
    $mouseControlEnabled ? "2px solid rgba(37, 138, 249, 0.75)" : "none"};
  outline-offset: 4px;

  /* Prevent text selection and context menus on touch devices */
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;

  ${({ size = 220, $deviceTheme }) => css`
    width: ${size}px;
    height: ${size}px;
    background-color: ${getTheme($deviceTheme).clickwheel.background};
    border: 1px solid ${getTheme($deviceTheme).clickwheel.centerButton.outline};

    ${Screen.SM.MediaQuery} {
      width: clamp(210px, 58vw, 248px);
      height: clamp(210px, 58vw, 248px);
    }

    ${Screen.XS.MediaQuery} {
      width: ${size * 0.8}px;
      height: ${size * 0.8}px;
    }
  `}
`;

const ButtonContainer = styled.div<{
  $placement: string;
}>`
  position: absolute;
  place-self: ${(props) => props.$placement};
  padding: 12px;

  /* Prevent text selection and touch callouts on long press */
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
`;

type CenterButtonProps = {
  $deviceTheme: DeviceThemeName;
  size: number;
};

const CenterButton = styled.div<CenterButtonProps>`
  user-select: none;
  border-radius: 50%;

  ${({ $deviceTheme, size }) => css`
    width: ${size}px;
    height: ${size}px;
    border: 1px solid ${getTheme($deviceTheme).clickwheel.centerButton.outline};
    background: ${getTheme($deviceTheme).clickwheel.centerButton.background};
    box-shadow: ${getTheme($deviceTheme).clickwheel.centerButton.boxShadow} 0px
      1em 3em inset;
  `}

  &:active {
    opacity: 0.8;
  }
`;

// Extract constant for center button size
const CENTER_BUTTON_SIZE = 90;
const MOUSE_ANGLE_OFFSET_THRESHOLD = 32;

/**
 * The ClickWheel component is a circular input that allows the user to interact with the iPod.
 * It contains four buttons: Menu, Rewind, Fast Forward, and Play/Pause.
 *
 * This component dispatches events based on the user's interactions with the ClickWheel
 * which can be listened to by other components.
 */
interface ClickWheelProps {
  mouseControlEnabled?: boolean;
}

export const ClickWheel = ({
  mouseControlEnabled = false,
}: ClickWheelProps) => {
  const { deviceTheme, clickSoundEnabled } = useSettings();

  useEffect(() => {
    if (clickSoundEnabled) {
      preloadClickSound();
    }
  }, [clickSoundEnabled]);

  const triggerClickSound = useCallback(() => {
    if (clickSoundEnabled) {
      playClickSound();
    }
  }, [clickSoundEnabled]);

  const iconColor = useMemo(
    () => getTheme(deviceTheme).clickwheel.button,
    [deviceTheme]
  );

  const rootContainerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLDivElement>(null);
  const rewindButtonRef = useRef<HTMLDivElement>(null);
  const fastForwardButtonRef = useRef<HTMLDivElement>(null);
  const playPauseButtonRef = useRef<HTMLDivElement>(null);

  const hasScrolledRef = useRef(false);
  const startPointRef = useRef({ x: 0, y: 0 });
  const isTouchRef = useRef(false);

  const lastScrollTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const lastDirectionRef = useRef<ScrollDirection | null>(null);
  const lastMouseAngleRef = useRef<number | null>(null);

  const handleWheelPress = useCallback(
    (point: { x: number; y: number }) => {
      // Menu button is handled by its own pointer event handlers (long press support)
      // so we exclude it from the pan gesture system
      if (checkIsPointWithinElement(point, rewindButtonRef.current)) {
        triggerClickSound();
        dispatchBackClickEvent();
      } else if (
        checkIsPointWithinElement(point, fastForwardButtonRef.current)
      ) {
        triggerClickSound();
        dispatchForwardClickEvent();
      } else if (checkIsPointWithinElement(point, playPauseButtonRef.current)) {
        triggerClickSound();
        dispatchPlayPauseClickEvent();
      }
    },
    [triggerClickSound]
  );

  const handlePan = useCallback(
    (event: PointerEvent, info: PanInfo) => {
      if (mouseControlEnabled && event.pointerType === "mouse") return;
      if (!rootContainerRef.current) {
        return;
      }

      const { centerPoint } = getCircularBoundingInfo(
        rootContainerRef.current.getBoundingClientRect()
      );
      const startPoint = startPointRef.current;
      const currentPoint = info.point;

      const startAngleDeg = getAngleBetweenPoints(startPoint, centerPoint);
      const currentAngleDeg = getAngleBetweenPoints(currentPoint, centerPoint);
      const angleDelta = currentAngleDeg - startAngleDeg;
      const threshold = isTouchRef.current
        ? TOUCH_ANGLE_OFFSET_THRESHOLD
        : ANGLE_OFFSET_THRESHOLD;
      const direction = getScrollDirection(angleDelta, threshold);
      const hasScrolled = Math.abs(angleDelta) > threshold;

      if (hasScrolled) {
        hasScrolledRef.current = true;
        startPointRef.current = currentPoint;

        const now = performance.now();
        const timeSinceLastTick = now - lastScrollTimeRef.current;
        const directionChanged = direction !== lastDirectionRef.current;

        if (
          directionChanged ||
          lastScrollTimeRef.current === 0 ||
          timeSinceLastTick > VELOCITY_TIMEOUT_MS
        ) {
          velocityRef.current = 0;
        } else {
          const rawVelocity = 1000 / timeSinceLastTick;
          velocityRef.current = (15 * velocityRef.current + rawVelocity) / 16;
        }

        lastScrollTimeRef.current = now;
        lastDirectionRef.current = direction;

        triggerClickSound();
        dispatchScrollEvent(direction, velocityRef.current);
      }
    },
    [mouseControlEnabled, triggerClickSound]
  );

  const handleMouseMove = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!mouseControlEnabled || !rootContainerRef.current) return;

      const { centerPoint, radius } = getCircularBoundingInfo(
        rootContainerRef.current.getBoundingClientRect()
      );
      const deltaX = event.clientX - centerPoint.x;
      const deltaY = event.clientY - centerPoint.y;
      const distance = Math.sqrt(deltaX ** 2 + deltaY ** 2);
      if (distance < radius * 0.42 || distance > radius) {
        lastMouseAngleRef.current = null;
        return;
      }

      const angle = getAngleBetweenPoints(
        { x: event.clientX, y: event.clientY },
        centerPoint
      );
      const previousAngle = lastMouseAngleRef.current;
      if (previousAngle === null) {
        lastMouseAngleRef.current = angle;
        return;
      }

      let angleDelta = angle - previousAngle;
      if (angleDelta > 180) angleDelta -= 360;
      if (angleDelta < -180) angleDelta += 360;
      if (Math.abs(angleDelta) < MOUSE_ANGLE_OFFSET_THRESHOLD) return;

      lastMouseAngleRef.current = angle;
      triggerClickSound();
      dispatchScrollEvent(angleDelta > 0 ? "clockwise" : "counter-clockwise");
    },
    [mouseControlEnabled, triggerClickSound]
  );

  const resetMouseAngle = useCallback(() => {
    lastMouseAngleRef.current = null;
  }, []);

  const handlePanEnd = useCallback(() => {
    velocityRef.current = 0;
    lastScrollTimeRef.current = 0;
    lastDirectionRef.current = null;

    setTimeout(() => {
      hasScrolledRef.current = false;
    }, 50);
  }, []);

  const handlePanStart = useCallback((event: PointerEvent) => {
    isTouchRef.current = event.pointerType === "touch";
    startPointRef.current = {
      x: event.clientX,
      y: event.clientY,
    };
  }, []);

  const handlePress = useCallback(
    (event: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
      // If the user just scrolled, ignore the click event that might follow
      if (hasScrolledRef.current) {
        return;
      }

      handleWheelPress({
        x: event.clientX,
        y: event.clientY,
      });
    },
    [handleWheelPress]
  );

  const handleKeyPress = useCallback(
    (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.key === " " ||
        event.key === "Spacebar"
      ) {
        event.preventDefault();
      }
      if (
        event.key.startsWith("Arrow") ||
        [
          " ",
          "Spacebar",
          "Enter",
          "Escape",
          "Backspace",
          "MediaPlayPause",
          "MediaTrackNext",
          "MediaTrackPrevious",
        ].includes(event.key)
      ) {
        triggerClickSound();
      }
      dispatchKeyboardEvent(event.key);
    },
    [triggerClickSound]
  );

  const handleCenterButtonPress = useCallback(() => {
    // If the user scrolled during a pan gesture, don't trigger a press event
    if (hasScrolledRef.current) {
      return;
    }

    triggerClickSound();
    dispatchCenterClickEvent();
  }, [triggerClickSound]);

  const handleCenterButtonLongPress = useCallback(() => {
    triggerClickSound();
    dispatchCenterLongClickEvent();
  }, [triggerClickSound]);

  const handleMenuButtonPress = useCallback(() => {
    // If the user scrolled during a pan gesture, don't trigger a press event
    if (hasScrolledRef.current) {
      return;
    }

    triggerClickSound();
    dispatchMenuClickEvent();
  }, [triggerClickSound]);

  const handleMenuButtonLongPress = useCallback(() => {
    // If the user scrolled, don't trigger the long press event
    if (hasScrolledRef.current) {
      return;
    }

    triggerClickSound();
    dispatchMenuLongPressEvent();
  }, [triggerClickSound]);

  useEventListener("keydown", handleKeyPress);

  const longPressHandlerProps = useLongPressHandler({
    onPress: handleCenterButtonPress,
    onLongPress: handleCenterButtonLongPress,
  });

  const menuLongPressHandlerProps = useLongPressHandler({
    onPress: handleMenuButtonPress,
    onLongPress: handleMenuButtonLongPress,
  });

  return (
    <RootContainer
      $deviceTheme={deviceTheme}
      $mouseControlEnabled={mouseControlEnabled}
      onClick={handlePress}
      onMouseMove={handleMouseMove}
      onMouseLeave={resetMouseAngle}
      onPanStart={handlePanStart}
      onPan={handlePan}
      onPanEnd={handlePanEnd}
      ref={rootContainerRef}
    >
      <ButtonContainer
        ref={menuButtonRef}
        $placement="start center"
        {...menuLongPressHandlerProps}
      >
        <MenuIcon color={iconColor} />
      </ButtonContainer>
      <ButtonContainer ref={rewindButtonRef} $placement="center start">
        <RewindIcon color={iconColor} />
      </ButtonContainer>
      <ButtonContainer $placement="center">
        <CenterButton
          size={CENTER_BUTTON_SIZE}
          $deviceTheme={deviceTheme}
          {...longPressHandlerProps}
        />
      </ButtonContainer>
      <ButtonContainer ref={fastForwardButtonRef} $placement="center end">
        <FastForwardIcon color={iconColor} />
      </ButtonContainer>
      <ButtonContainer ref={playPauseButtonRef} $placement="end center">
        <PlayPauseIcon color={iconColor} />
      </ButtonContainer>
    </RootContainer>
  );
};
