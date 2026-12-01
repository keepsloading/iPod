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
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  line-height: 1;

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
      // Enable the volume controls.
      setEnabled(true);
      setIsScrubbing(false);
    } else {
      // Disable the volume controls.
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
            ♥
          </ActionBtn>
          <ActionBtn
            type="button"
            aria-label="Previous track"
            onClick={() => void skipPrevious()}
          >
            ⏮
          </ActionBtn>
          <ActionBtn
            type="button"
            aria-label={playbackInfo.isPlaying ? "Pause" : "Play"}
            onClick={() => void togglePlayPause()}
          >
            {playbackInfo.isPlaying ? "⏸" : "▶"}
          </ActionBtn>
          <ActionBtn
            type="button"
            aria-label="Next track"
            onClick={() => void skipNext()}
          >
            ⏭
          </ActionBtn>
          <ActionBtn
            type="button"
            aria-label="Playback options"
            onClick={() => dispatchCenterLongClickEvent()}
          >
            ⋯
          </ActionBtn>
        </ActionRow>
      )}
    </Container>
  );
};

export default Controls;
