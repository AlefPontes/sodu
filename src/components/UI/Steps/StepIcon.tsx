import type { JourneyStep } from './journeySteps';

const StepIcon = ({ journeyStep }: { journeyStep: JourneyStep }) => {
  const Icon = journeyStep.icon;

  return (
    <span className={'tile ' + journeyStep.theme}>
      <Icon size={26} strokeWidth={1.8} />
    </span>
  );
};

export default StepIcon;
