import { started, type Journey, type Update } from '../../domain/model';
import { go } from '../UI';
import Hero from './Hero';
import JourneySteps from './JourneySteps';
import { JOURNEY_STEPS } from './Steps/journeySteps';

interface HomeProps {
  j: Journey;
  update: Update;
  help: () => void;
}

const Home = ({ j, update, help }: HomeProps) => {
  const next = JOURNEY_STEPS.findIndex((_, i) => !j.done.includes(i));
  const inProgress = JOURNEY_STEPS.some((_, i) => started(j, i));

  return (
    <>
      <Hero openHelpModal={help} go={go} inProgress={inProgress} next={next} />

      <JourneySteps j={j} update={update} />
    </>
  );
};

export default Home;
