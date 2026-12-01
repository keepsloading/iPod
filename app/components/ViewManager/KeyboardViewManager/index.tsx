import { AnimatePresence } from "motion/react";
import { KeyboardInstance } from "@/providers/ViewContextProvider";
import styled from "styled-components";

import KeyboardInput from "../components/KeyboardInput";

const RootContainer = styled.div<{ $isHidden: boolean }>`
  z-index: 101;
  position: absolute;
  height: 100%;
  width: 100%;
  pointer-events: ${({ $isHidden }) => ($isHidden ? "none" : "auto")};
`;

interface Props {
  viewStack: KeyboardInstance[];
}

const KeyboardViewManager = ({ viewStack }: Props) => {
  const isHidden = viewStack.length === 0;

  return (
    <RootContainer data-stack-type="keyboard" $isHidden={isHidden}>
      <AnimatePresence>
        {viewStack.map((view, index) => (
          <KeyboardInput
            key={`keyboard-${view.id}`}
            viewStack={viewStack}
            index={index}
            isHidden={index < viewStack.length - 1}
          />
        ))}
      </AnimatePresence>
    </RootContainer>
  );
};

export default KeyboardViewManager;
