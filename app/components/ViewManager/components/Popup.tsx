import { useMemo } from "react";

import { popInAnimation } from "@/animation";
import { SelectableListOption } from "@/components";
import { motion } from "motion/react";
import {
  useEventListener,
  useMenuHideView,
  useOptionSelect,
  useScrollHandler,
  useViewContext,
} from "@/hooks";
import { PopupInstance } from "@/providers/ViewContextProvider";
import styled, { css } from "styled-components";
import { IpodEvent } from "@/utils/events";

interface RootContainerProps {
  index: number;
}

/** Responsible for putting the view at the proper z-index. */
export const RootContainer = styled(motion.div)<RootContainerProps>`
  z-index: ${(props) => props.index};
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 8px;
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
  display: flex;
  flex-direction: column;
  background: linear-gradient(
    180deg,
    #a2a8b7 0%,
    rgba(38, 52, 88, 0.94) 20.6%,
    #28365a 100%
  );
  width: 90%;
  max-width: 92%;
  max-height: 100%;
  padding: 8px 10px;
  box-shadow: 0px 6px 5px rgba(0, 0, 0, 0.39);
  border: 2.5px solid white;
  border-radius: 12px;
  color: white;
  font-weight: 500;
  text-align: center;
  overflow: hidden;
`;

const TitleText = styled.h3`
  margin: 2px 0 4px;
  font-size: 14px;
  flex-shrink: 0;
`;

const DescriptionText = styled.p`
  margin: 2px 0 6px;
  font-size: 12px;
  line-height: 1.35;
  font-weight: 400;
  white-space: pre-line;
  overflow-wrap: anywhere;
  word-break: break-word;
  overflow-y: auto;
  flex: 1 1 auto;
  min-height: 0;
`;

const OptionsContainer = styled.div`
  display: flex;
  gap: 6px;
  flex-shrink: 0;
`;

const OptionText = styled.h3`
  margin: 0;
  padding: 5px 6px;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: linear-gradient(180deg, #8c94a8 0%, #334164 44.97%, #445070 100%);
  border: 2px solid #242e47;
  border-radius: 8px;

  text-shadow: 0px 0px 1px #505050;
`;

const OptionContainer = styled.div<{ $highlighted: boolean }>`
  flex: 1;
  min-width: 0;
  text-align: center;
  border: 2px solid transparent;
  margin-top: 4px;

  ${({ $highlighted }) =>
    $highlighted &&
    css`
      ${OptionText} {
        border: 2px solid #ececec;
        filter: brightness(120%);
      }
    `};
`;

interface Props {
  viewStack: PopupInstance[];
  index: number;
  isHidden: boolean;
}

const Popup = ({ viewStack, index, isHidden }: Props) => {
  const viewOptions = viewStack[index];
  useMenuHideView(viewOptions.id);
  const { hideView } = useViewContext();

  const listOptions: SelectableListOption[] = useMemo(() => {
    const listOptions = viewOptions.listOptions ?? [];

    return listOptions.length
      ? listOptions
      : [
          {
            type: "action",
            label: "Done",
            onSelect: () => {},
          },
        ];
  }, [viewOptions.listOptions]);

  const defaultSelected = viewOptions.defaultSelectedIndex != null
    ? listOptions[viewOptions.defaultSelectedIndex]
    : undefined;

  const [scrollIndex] = useScrollHandler(viewOptions.id, listOptions, defaultSelected);

  useOptionSelect({ id: viewOptions.id, options: listOptions, index: scrollIndex });

  useEventListener<IpodEvent>("centerclick", () => {
    hideView();
  });

  return (
    <RootContainer
      data-view-id={viewOptions.id}
      index={index}
      {...popInAnimation}
    >
      <ContentTransitionContainer $isHidden={isHidden}>
        <TitleText>{viewOptions.title}</TitleText>
        <DescriptionText>{viewOptions.description}</DescriptionText>
        <OptionsContainer>
          {listOptions.map((option, i) => (
            <OptionContainer
              key={`popup-option-${option.label}`}
              $highlighted={scrollIndex === i}
            >
              <OptionText>{option.label}</OptionText>
            </OptionContainer>
          ))}
        </OptionsContainer>
      </ContentTransitionContainer>
    </RootContainer>
  );
};

export default Popup;
