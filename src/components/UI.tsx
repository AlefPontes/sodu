import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { EditorProps, Journey } from '../domain/model';
import { describe } from '../domain/model';
import { JOURNEY_STEPS } from './UI/Steps/journeySteps';
import StepIcon from './UI/Steps/StepIcon';
import Modal from './Modals/Modal';

export function go(i: number) {
  location.hash = JOURNEY_STEPS[i].href;
}

interface InputProps {
  label: string;
  value: string;
  set: (v: string) => void;
  placeholder?: string;
  options?: readonly string[];
  kind?: 'number' | 'text' | 'date' | 'area';
  wide?: boolean;
  list?: string;
  required?: boolean;
  autoFocus?: boolean;
}
export function Field({
  label,
  value,
  set,
  placeholder,
  options,
  kind = 'text',
  wide,
  list,
  required,
  autoFocus,
}: InputProps) {
  const common = { value, required, autoFocus };

  return (
    <label className={'field ' + (wide ? 'wide' : '')}>
      <span>{label}</span>
      {options ? (
        <select {...common} onChange={(e) => set(e.target.value)}>
          <option value="">{placeholder || 'A definir'}</option>
          {(value && !options.includes(value)
            ? [value, ...options]
            : options
          ).map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : kind === 'area' ? (
        <textarea
          {...common}
          rows={3}
          placeholder={placeholder}
          onChange={(e) => set(e.target.value)}
        />
      ) : (
        <input
          {...common}
          list={list}
          type={kind === 'number' ? 'text' : kind}
          inputMode={kind === 'number' ? 'decimal' : undefined}
          placeholder={placeholder}
          onChange={(e) => {
            const v = e.target.value;
            if (kind !== 'number' || /^(?:\d{1,9}([.,]\d{0,2})?)?$/.test(v))
              set(v);
          }}
        />
      )}
    </label>
  );
}
export function Remove({
  title,
  action,
}: {
  title: string;
  action: () => void;
}) {
  const [show, set] = useState(false);
  return (
    <>
      <button
        type="button"
        className="icon danger"
        aria-label="Excluir"
        title="Excluir"
        onClick={() => set(true)}
      >
        <Trash2 size={18} />
      </button>
      {show && (
        <Modal title="Excluir item?" closeModal={() => set(false)}>
          <p>{title}</p>
          <div className="end">
            <button className="btn secondary" onClick={() => set(false)}>
              Cancelar
            </button>
            <button
              className="btn red"
              onClick={() => {
                set(false);
                action();
              }}
            >
              Excluir
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
export function Need({ i = 2 }: { i?: number }) {
  return (
    <div className="sheet empty">
      <StepIcon journeyStep={JOURNEY_STEPS[i]} />
      <h2>
        {i === 2 ? 'Comece pelas universidades' : 'Explore os cursos com IA'}
      </h2>
      <p>
        {i === 2
          ? 'Traga a lista de campi da IA. O SODU usará as opções identificadas para comparar custos, ingresso e preferências.'
          : 'A IA usará as suas preferências para sugerir cursos.'}
      </p>
      <button className="btn primary" onClick={() => go(i)}>
        {i === 2 ? 'Ir para universidades' : 'Escolher cursos'}
      </button>
    </div>
  );
}
export function CampusPicker({
  j,
  id,
  set,
}: {
  j: Journey;
  id: string;
  set: (v: string) => void;
}) {
  return (
    <label className="field">
      <span>Opção em análise</span>
      <select value={id} onChange={(e) => set(e.target.value)}>
        {j.campuses.map((a) => (
          <option key={a.id} value={a.id}>
            {describe(j, a)}
          </option>
        ))}
      </select>
    </label>
  );
}
export function useCampus({ j, update }: EditorProps) {
  const [id, set] = useState('');
  const a = j.campuses.find((a) => a.id === id) ?? j.campuses[0];
  const change = (fields: Partial<typeof a>) =>
    update({
      campuses: j.campuses.map((x) =>
        x.id === a.id ? { ...a, ...fields } : x,
      ),
    });
  return {
    a,
    change,
    picker: a ? <CampusPicker j={j} id={a.id} set={set} /> : null,
  };
}
