import { useMemo, useState, useRef } from 'react';
import {
  Check,
  ChevronRight,
  ClipboardCheck,
  Copy as CopyIcon,
  FileUp,
  Info,
  RefreshCw,
  Sparkles,
  SquarePen,
  CircleAlert,
  ExternalLink,
} from 'lucide-react';
import {
  contextSteps,
  correction,
  guides,
  makePrompt,
} from '../domain/prompts';
import {
  day,
  hasAnswer,
  incomplete,
  pad,
  started,
  titles,
  describe,
} from '../domain/model';
import type { Journey, Update } from '../domain/model';
import { importData } from '../domain/import';
import { estimate } from '../domain/logic';
import { Icon, Modal, Need, go } from './UI';
import { Explore, ProfileForm } from './Explore';
import { Admissions, Costs } from './Planning';
import { Decision } from './Decision';

const templates = import.meta.glob('../prompts/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

type Props = {
  step: number;
  j: Journey;
  confirm: (j: Journey, advance: boolean) => void;
};

function summary(j: Journey, i: number) {
  const n = j.courses.length,
    m = j.campuses.length,
    r = j.campuses.flatMap((a) => a.routes).length;
  return [
    ['Ficha de perfil', j.profile.city, j.profile.year]
      .filter(Boolean)
      .join(' · '),
    n === 1 ? '1 curso' : n + ' cursos',
    m === 1 ? '1 opção de campus' : m + ' opções de campus',
    'Custos e rotina',
    r === 1 ? '1 processo seletivo' : r + ' processos seletivos',
    'Análise da decisão',
  ][i];
}

function StageTitle({ step }: { step: number }) {
  return (
    <>
      <div className="crumb">
        <a href="#jornada">Minha jornada</a>
        <ChevronRight size={15} />
        Etapa {pad(step + 1)} de 06
      </div>
      <div className="intro split">
        <div className="flex items-center gap-4">
          <Icon i={step} />
          <h1>{titles[step]}</h1>
        </div>
      </div>
      <p className="subtitle">{guides[step].aim}</p>
    </>
  );
}

function Copy({
  value,
  label,
  primary = false,
}: {
  value: string;
  label: string;
  primary?: boolean;
}) {
  const [ok, set] = useState(false);
  const [manual, show] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      set(true);
      setTimeout(() => set(false), 3000);
    } catch {
      show(true);
    }
  }
  return (
    <>
      <button className={primary ? 'btn primary' : 'text-btn'} onClick={copy}>
        {ok ? <Check size={17} /> : <CopyIcon size={17} />}
        {ok ? 'Copiado' : label}
      </button>
      {manual && (
        <Modal close={() => show(false)} title="Copie o texto selecionado">
          <p className="mb-4">
            Use Ctrl+C no computador ou a opção Copiar no celular.
          </p>
          <textarea
            aria-label="Texto para copiar"
            rows={10}
            readOnly
            value={value}
            ref={(e) => {
              if (e) {
                e.focus();
                e.select();
              }
            }}
          />
        </Modal>
      )}
    </>
  );
}

function Instructions({ step, j }: { step: number; j: Journey }) {
  const [include, setInclude] = useState(true);
  const [show, setShow] = useState(false);
  const context = contextSteps(j, step);
  const prompt = useMemo(
    () =>
      makePrompt(
        templates['../prompts/' + (step + 1) + '.md'],
        j,
        step,
        include,
      ),
    [j, step, include],
  );
  return (
    <section className="sheet instructions">
      <div>
        <h2>
          <span className="step-num">1</span>Copie o prompt
        </h2>
        <p>
          Abra uma conversa nova no{' '}
          <a
            href="https://chatgpt.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            ChatGPT <ExternalLink size={14} />
          </a>{' '}
          ou na IA de sua preferência. Cole o prompt inteiro e envie.
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4">
          <Copy label="Copiar prompt" value={prompt} primary />
          <button className="text-btn" onClick={() => setShow(true)}>
            Ver prompt
          </button>
        </div>
        {context.length > 0 && (
          <p className="context">
            <ClipboardCheck size={16} />
            {include
              ? 'Inclui os dados de ' +
                context.map((k) => titles[k]).join(', ') +
                '.'
              : 'Sem dados da jornada.'}
          </p>
        )}
      </div>
      <div>
        <h2>
          <span className="step-num">2</span>Converse com a IA
        </h2>
        <p>
          {guides[step].chat
            .split('**')
            .map((s, i) => (i % 2 ? <code key={i}>{s}</code> : s))}
        </p>
      </div>
      {show && (
        <Modal title="Revisar prompt" close={() => setShow(false)}>
          <div className="stack">
            {context.length > 0 && (
              <label className="checkline">
                <input
                  type="checkbox"
                  checked={include}
                  onChange={(e) => setInclude(e.target.checked)}
                />
                Incluir os dados de {context.map((k) => titles[k]).join(', ')}
              </label>
            )}
            <p>
              Confira as informações antes de compartilhar. O SODU só copia o
              texto. Você escolhe onde enviá-lo.
            </p>
            <textarea
              aria-label="Prompt completo"
              className="prompt-text"
              value={prompt}
              rows={12}
              readOnly
            />
            <Copy value={prompt} label="Copiar prompt" primary />
          </div>
        </Modal>
      )}
    </section>
  );
}

function Review({
  step,
  base,
  value,
  onChange,
  cancel,
  confirm,
  existing,
}: {
  step: number;
  base: Journey;
  value: Journey;
  onChange: (v: Journey) => void;
  cancel: () => void;
  confirm: Props['confirm'];
  existing: boolean;
}) {
  const j = value;
  const update: Update = (delta) => {
    const next = { ...j, ...delta };
    if (delta.profile) next.profile = { ...delta.profile, date: day() };
    if (step < 5 && !delta.done) next.done = incomplete(j, 5);
    onChange(next);
  };
  const over =
    step === 3 && j.campuses.find((a) => (estimate(j, a).free ?? 0) < 0);
  const invalid =
    !hasAnswer(j, step) ||
    !!over ||
    (step === 0 && j.profile.original.trim().length < 40);
  const props = { j, update };
  const raw = j.originals[step] || j.profile.original;
  const needsSave = existing && base.done.includes(step);
  const warnings =
    step === 3 || step === 4
      ? j.campuses.filter((a) =>
          step === 3 ? !Object.values(a.cost).some(Boolean) : !a.routes.length,
        )
      : [];
  return (
    <div className="review">
      <div className="review-bar">
        <div>
          <p className="review-title">
            <ClipboardCheck size={20} />
            {summary(j, step)}
          </p>
          <p>
            {existing
              ? 'Confira e ajuste os dados salvos.'
              : 'Confira a prévia e corrija o que precisar antes de confirmar.'}
          </p>
        </div>
        <button className="text-btn" onClick={cancel}>
          {existing ? 'Cancelar edição' : 'Trocar resposta'}
        </button>
      </div>
      {!existing && started(base, step) && (
        <p className="review-note">
          Confira também os dados anteriores. Itens com o mesmo código serão
          atualizados. Você pode retirar itens da lista antes de salvar.
        </p>
      )}
      {!!warnings.length && (
        <p className="review-note">
          Faltam informações para{' '}
          {warnings.map((a) => a.id + ' · ' + a.name).join(', ')}. Você pode
          solicitar uma resposta complementar à IA.
        </p>
      )}
      {step === 0 ? (
        <ProfileForm {...props} />
      ) : step <= 2 ? (
        <Explore {...props} universities={step === 2} />
      ) : step === 3 ? (
        <Costs {...props} />
      ) : step === 4 ? (
        <Admissions {...props} />
      ) : (
        <Decision {...props} />
      )}
      <details className="fold mt-4">
        <summary>Conferir resposta original</summary>
        <pre>{raw}</pre>
      </details>
      <div className="end review-actions">
        {invalid && (
          <p role="alert" className="error">
            {over
              ? 'Revise as horas de ' + over.name + '.'
              : 'A resposta precisa conter dados válidos para continuar.'}
          </p>
        )}
        <button className="btn secondary" onClick={cancel}>
          Voltar
        </button>
        <button
          className="btn primary"
          disabled={invalid}
          onClick={() => confirm(j, !needsSave)}
        >
          <Check size={18} />
          {needsSave
            ? 'Salvar alterações'
            : step === 5
              ? 'Confirmar decisão'
              : 'Confirmar e continuar'}
        </button>
      </div>
    </div>
  );
}

function Saved({
  j,
  step,
  edit,
  restart,
}: {
  j: Journey;
  step: number;
  edit: () => void;
  restart: () => void;
}) {
  const next = titles.findIndex((_, i) => !j.done.includes(i));
  const rows = [
    [j.profile.original],
    j.courses.map((c) =>
      [c.name, c.degree, c.status, c.careers].filter(Boolean).join(' · '),
    ),
    j.campuses.map((a) => describe(j, a)),
    j.campuses.map((a) =>
      [a.name, estimate(j, a).monthLabel, estimate(j, a).freeLabel].join(' · '),
    ),
    j.campuses.flatMap((a) =>
      a.routes.map((r) => [a.name, r.name, r.date].filter(Boolean).join(' · ')),
    ),
    [j.recommendation, j.resolution, j.next].filter(Boolean),
  ][step];
  return (
    <div className="sheet stack">
      <div className="split">
        <h2 className="flex items-center gap-2">
          <ClipboardCheck size={23} />
          {summary(j, step)}
        </h2>
        <button className="btn secondary" onClick={edit}>
          <SquarePen size={17} />
          Editar resultado
        </button>
      </div>
      {!j.done.includes(step) && (
        <p className="callout">
          Dados anteriores mudaram. Revise este resultado ou faça uma nova
          análise com o prompt atualizado.
        </p>
      )}
      <div className="saved-lines">
        {rows.map((r, i) => (
          <p key={i}>{r}</p>
        ))}
      </div>
      {j.originals[step] && (
        <details className="fold">
          <summary>Ver resposta original da IA</summary>
          <pre>{j.originals[step]}</pre>
        </details>
      )}
      <div className="end">
        <button className="text-btn" onClick={restart}>
          <RefreshCw size={17} />
          Refazer com IA
        </button>
        <div className="grow" />
        {!j.done.includes(step) ? (
          <button className="btn primary" onClick={edit}>
            Revisar resultado
          </button>
        ) : next >= 0 ? (
          <button className="btn primary" onClick={() => go(next)}>
            Continuar jornada
          </button>
        ) : (
          <a className="btn primary" href="#relatorios">
            Ver relatórios
          </a>
        )}
      </div>
    </div>
  );
}

export function AIStage({ j, step, confirm }: Props) {
  const saved = hasAnswer(j, step);
  const [mode, setMode] = useState<'saved' | 'prompt' | 'editing' | 'preview'>(
    saved ? 'saved' : 'prompt',
  );
  const [paste, setPaste] = useState('');
  const [draft, setDraft] = useState<Journey>();
  const [error, setError] = useState('');
  const [example, showExample] = useState(false);
  const [loading, load] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ready = useMemo(() => {
    if (!paste.trim()) return {};
    try {
      const result = importData(paste, j, step);
      if (!hasAnswer(result.j, step))
        throw Error('Faltam dados para esta etapa. Peça a entrega final à IA.');
      return { result: result.j };
    } catch (e) {
      return {
        message:
          e instanceof Error && e.name === 'Error'
            ? e.message
            : 'A IA retornou algum campo em um formato inesperado. Peça uma correção no mesmo chat.',
      };
    }
  }, [paste, j, step]);
  function change(value: string) {
    setError('');
    setPaste(value);
  }
  async function read(f?: File) {
    if (!f) return;
    if (f.size > 2000000 || !/\.(md|markdown|yaml|yml|txt)$/i.test(f.name)) {
      setError('Escolha um arquivo Markdown, YAML ou TXT de até 2 MB.');
      return;
    }
    load(true);
    try {
      change(await f.text());
    } catch {
      setError('Não foi possível ler o arquivo. Cole o texto diretamente.');
    } finally {
      load(false);
    }
  }
  function switchTo(m: typeof mode, source?: Journey) {
    setDraft(source);
    setMode(m);
    window.scrollTo(0, 0);
  }
  if (step >= 3 && !j.campuses.length)
    return (
      <>
        <StageTitle step={step} />
        <Need />
      </>
    );
  return (
    <>
      <StageTitle step={step} />
      {mode === 'saved' && saved ? (
        <Saved
          j={j}
          step={step}
          edit={() => switchTo('editing', j)}
          restart={() => switchTo('prompt')}
        />
      ) : (mode === 'preview' || mode === 'editing') && draft ? (
        <Review
          existing={mode === 'editing'}
          base={j}
          step={step}
          value={draft}
          onChange={setDraft}
          confirm={confirm}
          cancel={() => switchTo(mode === 'editing' ? 'saved' : 'prompt')}
        />
      ) : (
        <>
          {saved && (
            <button className="text-btn mb-4" onClick={() => switchTo('saved')}>
              Voltar ao resultado salvo
            </button>
          )}
          {started(j, step) && !saved && (
            <p className="callout mb-5">
              Seus dados anteriores foram preservados. Use o prompt para pedir à
              IA uma análise atualizada.
            </p>
          )}
          <div className="ai-grid">
            <Instructions j={j} step={step} />
            <section
              className="sheet receive"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void read(e.dataTransfer.files[0]);
              }}
            >
              <h2>
                <span className="step-num">3</span>Traga a resposta final
              </h2>
              <p>{guides[step].paste}</p>
              <button
                className="text-btn example"
                onClick={() => showExample(true)}
              >
                <Info size={16} />
                Ver exemplo do que colar
              </button>
              <div className="paste-box">
                <textarea
                  value={paste}
                  aria-label="Resposta da IA"
                  rows={6}
                  onChange={(e) => change(e.target.value)}
                  placeholder="Cole aqui a resposta da IA ou arraste o arquivo…"
                />
                <div className="split">
                  <input
                    type="file"
                    hidden
                    accept=".md,.markdown,.yaml,.yml,.txt"
                    ref={input}
                    onChange={(e) => {
                      void read(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <button
                    className="text-btn"
                    onClick={() => input.current?.click()}
                  >
                    <FileUp size={16} />
                    Importar arquivo
                  </button>
                  {paste ? (
                    <button className="text-btn" onClick={() => change('')}>
                      Limpar
                    </button>
                  ) : (
                    <small>.md, .yaml ou .yml</small>
                  )}
                </div>
              </div>
              <div aria-live="polite">
                {ready.result && !error ? (
                  <div className="read-success">
                    <Check size={18} />
                    <span>
                      {summary(ready.result, step)} · pronto para revisar
                    </span>
                  </div>
                ) : error || ready.message ? (
                  <div className="read-warn">
                    <p>
                      <CircleAlert size={17} />
                      {error || ready.message}
                    </p>
                    <Copy
                      value={correction(step)}
                      label="Copiar pedido de correção"
                    />
                  </div>
                ) : null}
              </div>
              <button
                className="btn primary w-full"
                disabled={!!error || loading || !ready.result}
                onClick={() => switchTo('preview', ready.result)}
              >
                <Sparkles size={18} />
                Revisar resultado
              </button>
            </section>
          </div>
          {example && (
            <Modal title="O que colar no SODU" close={() => showExample(false)}>
              <div className="stack">
                <p>{guides[step].paste}</p>
                <div>
                  <b>Exemplo fictício em Markdown</b>
                  <pre className="example-block">{guides[step].example}</pre>
                </div>
                <p>
                  Traga os dados da sua conversa. Se vier um bloco YAML no fim
                  do relatório, o SODU dá preferência a ele. O site também
                  aceita o texto completo com os títulos e a formatação.
                </p>
                <button
                  className="btn primary self-end"
                  onClick={() => showExample(false)}
                >
                  Entendi
                </button>
              </div>
            </Modal>
          )}
        </>
      )}
    </>
  );
}
