import { LayoutGrid, List, BadgeCheck, ChevronRight } from 'lucide-react';
import { started, type Journey, type Update } from '../../domain/model';
import { JOURNEY_STEPS } from './Steps/journeySteps';
import StepIcon from './Steps/StepIcon';

interface JourneyStepsProps {
  j: Journey;
  update: Update;
}

const JourneySteps = ({ j, update }: JourneyStepsProps) => {
  const n = j.done.length;
  const list = j.view === 'list';

  return (
    <section className="journey" aria-label="Etapas da jornada">
      <div className="section-head">
        <h2>Etapas da jornada</h2>
        <div className="tracker">
          <span>
            <b>
              {n} de {JOURNEY_STEPS.length}
            </b>{' '}
            concluídas
          </span>
          <div
            role="progressbar"
            aria-label="Etapas concluídas"
            aria-valuenow={n}
            aria-valuemax={JOURNEY_STEPS.length}
            className="progress"
          >
            {JOURNEY_STEPS.map((step, i) => (
              <i key={step.id} className={i < n ? 'filled' : ''} />
            ))}
          </div>
        </div>
        <div className="switcher">
          <button
            aria-label="Ver em grade"
            title="Ver em grade"
            aria-pressed={!list}
            onClick={() => update({ view: 'grid' })}
          >
            <LayoutGrid size={18} />
          </button>
          <button
            aria-label="Ver em lista"
            title="Ver em lista"
            aria-pressed={list}
            onClick={() => update({ view: 'list' })}
          >
            <List size={20} />
          </button>
        </div>
      </div>
      <div className={list ? 'steps rows' : 'steps'}>
        {JOURNEY_STEPS.map((step, i) => {
          const done = j.done.includes(i);
          return (
            <a
              key={step.id}
              className={'stage ' + step.theme + (done ? ' complete' : '')}
              href={step.href}
            >
              <div className="step-top">
                <StepIcon journeyStep={step} />
                <span className="eyebrow">{step.label}</span>
                {done ? (
                  <BadgeCheck
                    className="tick"
                    size={23}
                    aria-label="Concluída"
                  />
                ) : started(j, i) ? (
                  <span className="ongoing">Em curso</span>
                ) : null}
              </div>
              <div className="step-text">
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </div>
              <span className="enter">
                <ChevronRight size={18} />
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
};

export default JourneySteps;
