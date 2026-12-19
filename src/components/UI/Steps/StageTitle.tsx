import { ChevronRight } from 'lucide-react';
import { pad } from '../../../domain/model';
import { JOURNEY_STEPS, type JourneyStep } from './journeySteps';
import StepIcon from './StepIcon';

const StageTitle = ({ journeyStep }: { journeyStep: JourneyStep }) => {
  return (
    <>
      <div className="crumb">
        <a href="#jornada">Minha jornada</a>
        <ChevronRight size={15} />
        Etapa {pad(journeyStep.order)} de {pad(JOURNEY_STEPS.length)}
      </div>
      <div className="intro split">
        <div className="flex items-center gap-4">
          <StepIcon journeyStep={journeyStep} />
          <h1>{journeyStep.title}</h1>
        </div>
      </div>
      <p className="subtitle">{journeyStep.description}</p>
    </>
  );
};

export default StageTitle;
