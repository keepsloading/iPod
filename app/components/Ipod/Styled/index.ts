import styled from "styled-components";
import { Screen, Unit } from "@/utils/constants";
import { DeviceThemeName, getTheme } from "@/utils/themes";

export const FullscreenButton = styled.button<{ $isFullscreen?: boolean }>`
  position: fixed;
  bottom: max(env(safe-area-inset-bottom), 14px);
  right: max(env(safe-area-inset-right), 14px);
  z-index: 50;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9999px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(20, 20, 24, 0.55);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: rgba(255, 255, 255, 0.85);
  cursor: pointer;
  transition:
    transform 0.18s ease,
    background 0.18s ease,
    opacity 0.18s ease;

  @media (min-width: 577px) {
    display: none;
  }

  ${Screen.SM.MediaQuery} {
    ${({ $isFullscreen }) =>
      $isFullscreen &&
      `
        display: none;
      `}
  }

  &:hover {
    background: rgba(20, 20, 24, 0.8);
    transform: scale(1.06);
  }

  &:active {
    transform: scale(0.94);
  }
`;

export const MouseControlButton = styled.button<{ $active: boolean }>`
  position: fixed;
  bottom: max(env(safe-area-inset-bottom), 14px);
  right: max(env(safe-area-inset-right), 14px);
  z-index: 50;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 9999px;
  border: 1px solid
    ${({ $active }) =>
      $active ? "rgba(96, 184, 255, 0.85)" : "rgba(255, 255, 255, 0.18)"};
  background: ${({ $active }) =>
    $active
      ? "linear-gradient(180deg, #54c8ff 0%, #258af9 100%)"
      : "rgba(20, 20, 24, 0.62)"};
  box-shadow: ${({ $active }) =>
    $active ? "0 0 14px rgba(37, 138, 249, 0.55)" : "none"};
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: white;
  cursor: pointer;
  transition:
    transform 0.18s ease,
    background 0.18s ease,
    box-shadow 0.18s ease;

  ${Screen.SM.MediaQuery} {
    display: none;
  }

  &:hover {
    transform: scale(1.06);
  }

  &:active {
    transform: scale(0.94);
  }
`;

export const Shell = styled.div<{ $deviceTheme: DeviceThemeName }>`
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 370px;
  max-height: 37em;
  margin: auto;
  border-radius: 30px;
  box-shadow: inset 0 0 2.4em #555;
  background: ${({ $deviceTheme }) => getTheme($deviceTheme).body.background};
  -webkit-box-reflect: below
    0px -webkit-gradient(
      linear,
      left top,
      left bottom,
      from(transparent),
      color-stop(50%, transparent),
      to(rgba(250, 250, 250, 0.3))
    );
  animation: descend 0.8s cubic-bezier(0.22, 1, 0.36, 1);
  overflow: hidden;

  @media (prefers-color-scheme: dark) {
    box-shadow: inset 0 0 2.4em black;
  }

  ${Screen.SM.MediaQuery} {
    animation: none;
    width: 100vw;
    max-width: 430px;
    height: 100dvh;
    min-height: 100dvh;
    max-height: unset;
    border-radius: 0;
    padding: max(env(safe-area-inset-top), 14px) 16px
      max(env(safe-area-inset-bottom), 14px);
    justify-content: space-between;
    -webkit-box-reflect: unset;
  }

  @keyframes descend {
    0% {
      transform: scale(0.85);
      opacity: 0;
    }

    100% {
      transform: scale(1);
      opacity: 1;
    }
  }
`;

export const ScreenContainer = styled.div`
  position: relative;
  height: 260px;
  margin: ${Unit.LG} ${Unit.LG} 0;
  border: 4px solid black;
  border-radius: ${Unit.XS};
  overflow: hidden;
  background: white;
  animation: fadeFromBlack 0.4s ease-out;

  @keyframes fadeFromBlack {
    0% {
      filter: brightness(0);
    }
  }

  ${Screen.SM.MediaQuery} {
    flex: 0 0 auto;
    width: 100%;
    height: auto;
    aspect-ratio: 4 / 3;
    max-height: 44dvh;
    margin: 0;
    border: 4px solid #111;
    border-radius: 10px;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  }
`;

export const ClickWheelContainer = styled.div`
  margin: auto;

  ${Screen.SM.MediaQuery} {
    flex: 1;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0;
  }
`;

export const Sticker = styled.div<{ $deviceTheme: DeviceThemeName }>`
  position: absolute;
  background: ${({ $deviceTheme }) =>
    getTheme($deviceTheme).body.sticker1?.background};
  ${({ $deviceTheme: deviceTheme }) =>
    getTheme(deviceTheme).body.sticker1?.styles ?? {}};
`;

export const Sticker2 = styled.div<{ $deviceTheme: DeviceThemeName }>`
  position: absolute;
  background: ${({ $deviceTheme }) =>
    getTheme($deviceTheme).body.sticker2?.background};
  ${({ $deviceTheme: deviceTheme }) =>
    getTheme(deviceTheme).body.sticker2?.styles ?? {}};
`;

export const Sticker3 = styled.div<{ $deviceTheme: DeviceThemeName }>`
  position: absolute;
  background: ${({ $deviceTheme }) =>
    getTheme($deviceTheme).body.sticker3?.background};
  ${({ $deviceTheme: deviceTheme }) =>
    getTheme(deviceTheme).body.sticker3?.styles ?? {}};
`;
