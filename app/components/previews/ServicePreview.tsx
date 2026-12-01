import { motion } from "motion/react";
import { useSettings } from "@/hooks";
import styled from "styled-components";
import { Unit } from "@/utils/constants";
import youtubeMusicIcon from "@public/youtube_music_icon.svg";

const Container = styled(motion.div)`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: white;
  background: linear-gradient(180deg, #b1b5c0 0%, #686e7a 100%);
`;

const Image = styled.img`
  height: 6em;
  width: 6em;
  margin: ${Unit.XS};
`;

const Text = styled.h3`
  margin: 4px 0 0;
  font-size: 16px;
  font-weight: 600;
`;

const Subtext = styled(Text)`
  font-size: 14px;
  font-weight: 400;
`;

const strings = {
  youtube: "YouTube Music",
  none: "Not signed in",
  selected: "Selected service",
};

const ServicePreview = () => {
  const { isYoutubeAuthorized } = useSettings();

  const text = isYoutubeAuthorized ? strings.youtube : strings.none;

  return (
    <Container>
      <Image alt="YouTube Music" src={youtubeMusicIcon.src} />
      <Text>{text}</Text>
      <Subtext>{strings.selected}</Subtext>
    </Container>
  );
};

export default ServicePreview;
