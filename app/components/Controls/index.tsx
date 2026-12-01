import { useCallback, useState } from "react";

import {
  useAudioPlayer,
  useEventListener,
  useVolumeHandler,
} from "@/hooks";
import { useLikedSongs } from "@/hooks/utils/useLikedSongs";
import styled from "styled-components";
import { Unit } from "@/utils/constants";

import Scrubber from "./Scrubber";
import TrackProgress from "./TrackProgress";
import VolumeBar from "./VolumeBar";
import { dispatchCenterLongClickEvent, IpodEvent } from "@/utils/events";

const Container = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 0 ${Unit.MD};
`;

const BarSlot = styled.div`
  position: relative;
  width: 100%;
  height: 22px;
`;

interface ContainerProps {
  $isHidden: boolean;
}

const MainContainer = styled.div<ContainerProps>`
  position: absolute;
  top: 0;
  bottom: 0;
  left: ${Unit.XS};
  right: ${Unit.XS};
  transition: transform 0.3s;

  transform: ${(props) => props.$isHidden && "translateX(-110%)"};
`;

const ScrubberContainer = styled.div<ContainerProps>`
  position: absolute;
  top: 0;
  bottom: 0;
  left: ${Unit.XS};
  right: ${Unit.XS};
  transition: transform 0.3s;

  transform: ${(props) => props.$isHidden && "translateX(110%)"};
`;

const ActionRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin-top: 6px;
`;

const ActionBtn = styled.button<{ $active?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 24px;
  padding: 0;
  border: 1px solid rgba(0, 0, 0, 0.14);
  border-radius: 6px;
  background: ${({ $active }) =>
    $active
      ? "linear-gradient(180deg, #ff5e7e 0%, #e0245e 100%)"
      : "linear-gradient(180deg, #f8f9fa 0%, #dee2e6 100%)"};
  color: ${({ $active }) => ($active ? "#ffffff" : "#2b2d30")};
  cursor: pointer;

  &:active {
    transform: scale(0.92);
  }
`;

const Controls = () => {
  const { volume, active, setEnabled, increaseVolume, decreaseVolume } =
    useVolumeHandler();
  const {
    nowPlayingItem,
    playbackInfo,
    togglePlayPause,
    skipNext,
    skipPrevious,
  } = useAudioPlayer();
  const { isLiked, toggleLike } = useLikedSongs();
  const [isScrubbing, setIsScrubbing] = useState(false);

  const handleCenterClick = useCallback(() => {
    if (isScrubbing) {
      setEnabled(true);
      setIsScrubbing(false);
    } else {
      setEnabled(false);
      setIsScrubbing(true);
    }
  }, [isScrubbing, setEnabled]);

  const handleForwardScroll = useCallback(() => {
    if (!isScrubbing) {
      increaseVolume();
    }
  }, [isScrubbing, increaseVolume]);

  const handleBackwardScroll = useCallback(() => {
    if (!isScrubbing) {
      decreaseVolume();
    }
  }, [isScrubbing, decreaseVolume]);

  useEventListener<IpodEvent>("centerclick", handleCenterClick);
  useEventListener<IpodEvent>("forwardscroll", handleForwardScroll);
  useEventListener<IpodEvent>("backwardscroll", handleBackwardScroll);

  const liked = isLiked(nowPlayingItem?.id);

  const handleToggleLike = useCallback(() => {
    if (!nowPlayingItem) return;
    toggleLike({
      id: nowPlayingItem.id,
      name: nowPlayingItem.name,
      artistName: nowPlayingItem.artistName,
      albumName: nowPlayingItem.albumName,
      duration: nowPlayingItem.duration,
      trackNumber: nowPlayingItem.trackNumber,
      url:
        nowPlayingItem.url ||
        `https://www.youtube.com/watch?v=${encodeURIComponent(nowPlayingItem.id)}`,
      artwork: nowPlayingItem.artwork,
    });
  }, [nowPlayingItem, toggleLike]);

  return (
    <Container>
      <BarSlot>
        <ScrubberContainer $isHidden={isScrubbing || !active}>
          <VolumeBar percent={volume * 100} />
        </ScrubberContainer>
        <MainContainer $isHidden={isScrubbing || active}>
          <TrackProgress />
        </MainContainer>
        <ScrubberContainer $isHidden={!isScrubbing}>
          <Scrubber isScrubbing={isScrubbing} />
        </ScrubberContainer>
      </BarSlot>
      {nowPlayingItem && (
        <ActionRow>
          <ActionBtn
            type="button"
            $active={liked}
            aria-label={liked ? "Unlike song" : "Like song"}
            onClick={handleToggleLike}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </ActionBtn>
          <ActionBtn
            type="button"
            aria-label="Previous track"
            onClick={() => void skipPrevious()}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
              <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
            </svg>
          </ActionBtn>
          <ActionBtn
            type="button"
            aria-label={playbackInfo.isPlaying ? "Pause" : "Play"}
            onClick={() => void togglePlayPause()}
          >
            {playbackInfo.isPlaying ? (
              <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </ActionBtn>
          <ActionBtn
            type="button"
            aria-label="Next track"
            onClick={() => void skipNext()}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
              <path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z" />
            </svg>
          </ActionBtn>
          <ActionBtn
            type="button"
            aria-label="Playback options"
            onClick={() => dispatchCenterLongClickEvent()}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
              <circle cx="5" cy="12" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="19" cy="12" r="2" />
            </svg>
          </ActionBtn>
        </ActionRow>
      )}
    </Container>
  );
};

export default Controls;
