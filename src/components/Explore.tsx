import { useState } from 'react';
import { Check, Pencil } from 'lucide-react';
import {
  campusSchema,
  courseSchema,
  describe,
  incomplete,
  readNum,
} from '../domain/model';
import type {
  Journey,
  EditorProps,
  Campus,
  Course,
  Profile,
} from '../domain/model';
import { Field, Need, Remove } from './UI';
import Modal from './Modals/Modal';

export function ProfileForm({ j, update }: EditorProps) {
  const p = j.profile;
  const set = (delta: Partial<Profile>) =>
    update({ profile: { ...p, ...delta } });
  return (
    <div className="sheet stack">
      <h2>Ficha de perfil</h2>
      <div className="fields">
        <Field
          label="Cidade e estado"
          value={p.city}
          set={(city) => set({ city })}
          placeholder="Não identificado"
        />
        <Field
          label="Ingresso previsto"
          value={p.year}
          set={(year) => set({ year })}
          placeholder="Não identificado"
        />
      </div>
      <label className="field">
        <span>Ficha recebida da IA</span>
        <textarea
          rows={11}
          value={p.original}
          onChange={(e) => set({ original: e.target.value })}
        />
      </label>
      <details className="fold">
        <summary>Ajustar o orçamento e os limites</summary>
        <div className="fields">
          <Budget p={p} set={set} />
          <Field
            wide
            kind="area"
            label="Condições obrigatórias"
            value={p.limits}
            set={(limits) => set({ limits })}
          />
        </div>
      </details>
    </div>
  );
}
export function Budget({
  p,
  set,
}: {
  p: Profile;
  set: (delta: Partial<Profile>) => void;
}) {
  return (
    <>
      <Field
        kind="number"
        label="Limite mensal (R$)"
        placeholder="Se você já tiver um valor"
        value={p.ceiling}
        set={(ceiling) => set({ ceiling, strict: !!ceiling && p.strict })}
      />
      <label className="checkline">
        <input
          type="checkbox"
          disabled={!p.ceiling}
          checked={p.strict}
          onChange={(e) => set({ strict: e.target.checked })}
        />
        Excluir da decisão as opções acima desse limite
      </label>
    </>
  );
}
const degrees = [
  'Bacharelado',
  'Licenciatura',
  'Engenharia',
  'Tecnólogo',
  'BI',
];
function CourseEditor({
  c,
  edit,
}: {
  c: Course;
  edit: (v: Partial<Course>) => void;
}) {
  return (
    <div className="fields">
      <Field
        wide
        required
        autoFocus
        label="Nome do curso"

        placeholder="Nome da graduação"
        value={c.name}
        set={(name) => edit({ name })}
      />
      <Field
        label="Grau"
        options={degrees}
        value={c.degree}
        set={(degree) => edit({ degree })}
      />
      <Field
        label="Interesse"
        options={['Prioritário', 'Exploratório', 'Descartado']}
        value={c.status}
        set={(status) => edit({ status })}
      />
      <details className="wide">
        <summary>Carreiras e pontos a investigar</summary>
        <div className="fields mt-4">
          <Field
            label="Disciplinas e projetos"
            kind="area"
            value={c.subjects}
            set={(subjects) => edit({ subjects })}
          />
          <Field
            label="Caminhos profissionais"
            kind="area"
            value={c.careers}
            set={(careers) => edit({ careers })}
          />
          <Field
            label="Possíveis dificuldades"
            kind="area"
            value={c.risks}
            set={(risks) => edit({ risks })}
          />
          <Field
            label="Como testar esse interesse?"
            kind="area"
            value={c.test}
            set={(test) => edit({ test })}
            placeholder="Ex. experimentar uma aula e anotar se gostei das tarefas."
          />
        </div>
      </details>
    </div>
  );
}
function CampusEditor({
  a,
  j,
  edit,
}: {
  a: Campus;
  j: Journey;
  edit: (v: Partial<Campus>) => void;
}) {
  const tiers = ['Faixa 1', 'Faixa 2', 'Faixa 3', 'Inconclusivo'];
  return (
    <div className="fields">
      <label className="field wide">
        <span>Curso</span>
        <select
          required
          value={a.courseId}
          onChange={(e) => edit({ courseId: e.target.value })}
        >
          {j.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.degree ? ' · ' + c.degree : ''}
            </option>
          ))}
        </select>
      </label>
      <Field
        wide
        required
        autoFocus
        label="Universidade"
        placeholder="Nome ou sigla"
        value={a.name}
        set={(name) => edit({ name })}
      />
      <Field
        label="Campus"
        value={a.campus}
        set={(campus) => edit({ campus })}
      />
      <Field
        label="Cidade e UF"
        value={a.city}
        set={(city) => edit({ city })}
      />
      <Field
        label="Turno"
        options={[
          'Integral',
          'Matutino',
          'Vespertino',
          'Noturno',
          'Diurno',
          'Flexível',
        ]}
        value={a.shift}
        set={(shift) => edit({ shift })}
      />
      <Field
        label="Modalidade"
        options={['Presencial', 'EAD', 'Semipresencial']}
        value={a.format}
        set={(format) => edit({ format })}
      />
      <Field
        wide
        kind="number"
        label="Duração em semestres"
        value={a.semesters}
        set={(semesters) => edit({ semesters })}
        placeholder="Usada no cálculo do custo total"
      />
      <details className="wide">
        <summary>Formação, oportunidades e fontes</summary>
        <p className="muted mt-3 mb-4">
          Compare as ofertas entre si. A faixa 1 indica o grupo mais favorável e
          a 3, o menos favorável.
        </p>
        <div className="fields">
          <Field
            label="Formação acadêmica"
            options={tiers}
            value={a.academic}
            set={(academic) => edit({ academic })}
          />
          <Field
            label="Oportunidades profissionais"
            options={tiers}
            value={a.professional}
            set={(professional) => edit({ professional })}
          />
          <Field
            label="Diferenciais"
            kind="area"
            value={a.opportunities}
            set={(opportunities) => edit({ opportunities })}
          />
          <Field
            label="Riscos e lacunas"
            kind="area"
            value={a.issues}
            set={(issues) => edit({ issues })}
          />
          <Field
            label="Cobertura das evidências"
            options={['Alta', 'Média', 'Baixa']}
            value={a.evidence}
            set={(evidence) => edit({ evidence })}
          />
          <Field
            label="Fontes e datas"
            value={a.source}
            set={(source) => edit({ source })}
          />
        </div>
      </details>
    </div>
  );
}
export function Explore({
  j,
  update,

  universities: u,
}: EditorProps & { universities: boolean }) {
  const rows = u ? j.campuses : j.courses;
  const [draft, setDraft] = useState<Course | Campus>();
  const [error, setError] = useState('');
  if (u && !j.courses.length) return <Need i={1} />;
  const noun = u ? 'universidade' : 'curso';
  function remove(id: string) {
    const courses = j.courses.filter((c) => c.id !== id);
    const campuses = j.campuses.filter((a) => a.id !== id && a.courseId !== id);
    update({
      courses,
      campuses,
      choice: campuses.some((a) => a.id === j.choice) ? j.choice : '',
      done: incomplete(
        j,
        ...(!courses.length ? [1] : []),
        ...(campuses.length !== j.campuses.length ? [2, 3, 4, 5] : []),
      ),
    });
  }
  function save() {
    if (!draft?.name.trim()) {
      setError('Preencha o nome.');
      return;
    }
    const normalize = (v: string) => v.trim().toLocaleLowerCase();
    if ('courseId' in draft) {
      const a = campusSchema.parse(draft);
      if (
        a.semesters &&
        (!Number.isInteger(readNum(a.semesters)) || readNum(a.semesters) < 1)
      ) {
        setError('Use uma quantidade inteira de semestres maior que zero.');
        return;
      }
      if (
        j.campuses.some(
          (b) =>
            b.id !== a.id &&
            normalize(describe(j, b)) === normalize(describe(j, a)),
        )
      ) {
        setError('Esta oferta já está na sua lista.');
        return;
      }
      update({
        campuses: j.campuses.map((x) => (x.id === a.id ? a : x)),
        done: incomplete(j, 3, 4, 5),
      });
    } else {
      const c = courseSchema.parse(draft);
      if (
        j.courses.some(
          (b) =>
            b.id !== c.id &&
            normalize(b.name) === normalize(c.name) &&
            c.degree === b.degree,
        )
      ) {
        setError('Este curso já está na sua lista.');
        return;
      }
      update({
        courses: j.courses.map((x) => (x.id === c.id ? c : x)),
        done: incomplete(j, 5),
      });
    }
    setDraft(undefined);
  }
  return (
    <div className="sheet">
      <div className="split mb-4">
        <h2>{u ? 'Minhas opções' : 'Meus cursos'}</h2>
      </div>
      {!rows.length ? (
        <p className="empty-note">
          Nenhum item restante. Volte à resposta e solicite uma nova lista à IA.
        </p>
      ) : (
        rows.map((x) => {
          const linked = j.campuses.filter((a) => a.courseId === x.id).length;
          return (
            <div key={x.id} className="record">
              <button
                className="text-left grow"
                onClick={() => {
                  setDraft(x);
                  setError('');
                }}
              >
                <small className="row-id">{x.id}</small>
                <strong>{x.name}</strong>
                <p className="muted">
                  {'courseId' in x
                    ? describe(j, x).slice(x.name.length + 3)
                    : [x.degree, x.status, x.careers]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
              </button>
              <button
                className="icon"
                aria-label={'Editar ' + x.name}
                onClick={() => {
                  setDraft(x);
                  setError('');
                }}
              >
                <Pencil size={17} />
              </button>
              <Remove
                title={
                  'Excluir ' +
                  x.name +
                  '? ' +
                  (linked
                    ? 'As ofertas vinculadas a esse curso também serão excluídas. '
                    : '') +
                  (linked || u
                    ? 'Isso inclui os custos, processos e avaliações associados.'
                    : '')
                }
                action={() => remove(x.id)}
              />
            </div>
          );
        })
      )}
      {!u && (
        <div className="mt-6">
          <Field
            label="Dúvidas em aberto"
            kind="area"
            placeholder="Anote dúvidas para comparar as opções depois."
            value={j.doubts}
            set={(doubts) => update({ doubts })}
          />
        </div>
      )}
      {draft && (
        <Modal title={'Editar ' + noun} closeModal={() => setDraft(undefined)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            {'courseId' in draft ? (
              <CampusEditor
                a={draft}
                j={j}
                edit={(v) => setDraft({ ...draft, ...v })}
              />
            ) : (
              <CourseEditor
                c={draft}
                edit={(v) => setDraft({ ...draft, ...v })}
              />
            )}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <div className="end">
              <button
                type="button"
                className="btn secondary"
                onClick={() => setDraft(undefined)}
              >
                Cancelar
              </button>
              <button className="btn primary">
                <Check size={17} />
                Salvar {noun}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
