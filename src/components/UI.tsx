import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  Landmark,
  Scale,
  Trash2,
  UserRound,
  Wallet,
  X,
  LayoutGrid,
  List,
  Sparkles,
  BadgeCheck,
} from 'lucide-react';
import type { EditorProps, Journey, Update } from '../domain/model';
import { describe, pad, started, titles } from '../domain/model';

export const icons = [
  UserRound,
  BookOpen,
  Landmark,
  Wallet,
  CalendarDays,
  Scale,
];
export const descriptions = [
  'Converse com a IA sobre seus interesses e prioridades.',
  'Revise os cursos sugeridos e as carreiras que eles oferecem.',
  'Compare os cursos e campi encontrados pela IA.',
  'Estime os gastos e veja como seria sua semana em cada cidade.',
  'Confira os processos seletivos, as notas e os prazos de inscrição.',
  'Pese os critérios e descubra quais opções combinam com você.',
];
export function Icon({ i }: { i: number }) {
  const Symbol = icons[i];
  return (
    <span className={'tile theme' + i}>
      <Symbol size={26} strokeWidth={1.8} />
    </span>
  );
}
export function go(i: number) {
  location.hash = 'etapa/' + (i + 1);
}
export function Home({
  j,
  update,
  help,
}: {
  j: Journey;
  update: Update;
  help: () => void;
}) {
  const n = j.done.length;
  const next = titles.findIndex((_, i) => !j.done.includes(i));
  const list = j.view === 'list';
  const inProgress = titles.some((_, i) => started(j, i));
  return (
    <>
      <section className="hero">
        <div>
          <h1>Minha jornada</h1>
          <p>Escolha seu curso e sua universidade com IA.</p>
          <div className="hero-buttons">
            <button
              className="btn primary cta"
              onClick={() =>
                next === -1 ? (location.hash = 'relatorios') : go(next)
              }
            >
              <Sparkles size={20} />
              {next === -1
                ? 'Ver relatórios'
                : inProgress
                  ? 'Continuar jornada'
                  : 'Começar com IA'}
            </button>
            <button className="text-btn" onClick={help}>
              Como funciona
            </button>
          </div>
        </div>
      </section>
      <section className="journey" aria-label="Etapas da jornada">
        <div className="section-head">
          <h2>Etapas da jornada</h2>
          <div className="tracker">
            <span>
              <b>{n} de 6</b> concluídas
            </span>
            <div
              role="progressbar"
              aria-label="Etapas concluídas"
              aria-valuenow={n}
              aria-valuemax={6}
              className="progress"
            >
              {titles.map((title, i) => (
                <i key={title} className={i < n ? 'filled' : ''} />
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
          {titles.map((name, i) => {
            const done = j.done.includes(i);
            return (
              <a
                key={name}
                className={'stage theme' + i + (done ? ' complete' : '')}
                href={'#etapa/' + (i + 1)}
              >
                <div className="step-top">
                  <Icon i={i} />
                  <span className="eyebrow">Etapa {pad(i + 1)}</span>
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
                  <h3>{name}</h3>
                  <p>{descriptions[i]}</p>
                </div>
                <span className="enter">
                  <ChevronRight size={18} />
                </span>
              </a>
            );
          })}
        </div>
      </section>
    </>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const id = useId();
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog-inner">
        <div className="flex justify-between items-center mb-5 gap-3">
          <h2 id={id}>{title}</h2>
          <button className="icon" aria-label="Fechar" onClick={close}>
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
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
        <Modal title="Excluir item?" close={() => set(false)}>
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
      <Icon i={i} />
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
