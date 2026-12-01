import { fadeScale } from "@/animation";
import { AnimatePresence, motion } from "motion/react";
import styled from "styled-components";
import * as Utils from "@/utils";

import BacksideContent from "./BacksideContent";
import type { Point } from "./CoverFlow";

interface ContainerProps {
  $index: number;
  $activeIndex: number;
  $isSelected: boolean;
}

const Container = styled(motion.div)<ContainerProps>`
  z-index: ${(props) => 1 - Math.abs(props.$index - props.$activeIndex)};
  position: absolute;
  height: 8em;
  width: 8em;
  transform-style: preserve-3d;
  transform-origin: center center;
  will-change: transform, opacity;
  -webkit-box-reflect: ${(props) =>
    props.$isSelected
      ? "none"
      : "below 0px -webkit-gradient(linear, left top, left bottom, from(transparent), color-stop(70%, transparent), to(rgba(240, 240, 240, 0.2)))"};
`;

const Artwork = styled.img`
  z-index: 0;
  position: absolute;
  height: 8em;
  width: 8em;
  transition: opacity 0.2s ease-out;
`;

const Backside = styled(motion.div)`
  position: relative;
  height: 100%;
  width: 100%;
`;

interface Props {
  index: number;
  activeIndex: number;
  midpoint: Point;
  album: MediaApi.Album;
  isSelected: boolean;
  playingAlbum: boolean;
  setPlayingAlbum: (val: boolean) => void;
}

const AlbumCover = ({
  album,
  midpoint,
  index,
  activeIndex,
  isSelected,
  playingAlbum,
  setPlayingAlbum,
}: Props) => {
  const isVisible = index > activeIndex - 7 && index < activeIndex + 7;
  const isActive = index === activeIndex;
  const offset = index - activeIndex;
  const distance = Math.abs(offset);
  const isPlaying = isSelected && playingAlbum;
  const isHidden = !isActive && playingAlbum;
  const centerX = midpoint.x - 64;
  const x = isPlaying ? midpoint.x / 9 : centerX + offset * 56;
  const y = isPlaying ? 8 : isSelected ? 32 : isActive ? 4 : 0;
  const z = isPlaying ? 20 : isActive ? 30 : -Math.min(distance, 6) * 24;
  const rotateY = isPlaying
    ? 35
    : isSelected
      ? -180
      : isActive
        ? 0
        : offset < 0
          ? 62
          : -62;
  const scale = isPlaying
    ? 1
    : isSelected
      ? 0.96
      : isActive
        ? 1
        : Math.max(0.72, 1 - distance * 0.035);
  const opacity = isHidden
    ? 0
    : Math.max(0.5, 1 - Math.max(distance - 4, 0) * 0.25);

  return isVisible ? (
    <Container
      $index={index}
      $activeIndex={activeIndex}
      $isSelected={isSelected}
      animate={{ x, y, z, rotateY, scale, opacity }}
      transition={{
        x: { type: "spring", stiffness: 280, damping: 30, mass: 0.65 },
        y: { type: "spring", stiffness: 280, damping: 30, mass: 0.65 },
        z: { type: "spring", stiffness: 280, damping: 30, mass: 0.65 },
        rotateY: { type: "spring", stiffness: 280, damping: 30, mass: 0.65 },
        scale: { type: "spring", stiffness: 280, damping: 30, mass: 0.65 },
        opacity: { duration: 0.18 },
      }}
    >
      <Artwork
        src={Utils.getArtwork(300, album.artwork?.url)}
        loading={distance <= 3 ? "eager" : "lazy"}
        decoding="async"
        style={{ opacity: isSelected && !playingAlbum ? 0 : 1 }}
      />
      <AnimatePresence>
        {isSelected && !playingAlbum && (
          <Backside {...fadeScale}>
            <BacksideContent
              albumId={album.id}
              setPlayingAlbum={setPlayingAlbum}
            />
          </Backside>
        )}
      </AnimatePresence>
    </Container>
  ) : null;
};

export default AlbumCover;
