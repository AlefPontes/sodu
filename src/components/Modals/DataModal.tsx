import { useRef, useState } from 'react';
import { day, fresh, started, type Journey } from '../../domain/model';
import { importData, readProject } from '../../domain/import';
import Modal from './Modal';
import { download, panel } from '../../domain/export';
import { Download, FileUp, ShieldCheck, Trash2 } from 'lucide-react';
import { JOURNEY_STEPS } from '../UI/Steps/journeySteps';

type Props = {
  j: Journey;
  closeModal: () => void;
  apply: (j: Journey) => void;
};

const DataModal = ({ j, closeModal, apply }: Props) => {
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<ReturnType<typeof importData>>();
  const [reset, setReset] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const empty = !JOURNEY_STEPS.some((_, i) => started(j, i));

  const receive = (raw: string) => {
    setMessage('');
    try {
      setResult(importData(raw, j));
    } catch (e) {
      setMessage(
        e instanceof Error && e.name === 'Error'
          ? e.message
          : 'O arquivo não segue o formato do SODU. Confira as informações e tente novamente.',
      );
    }
  };

  async function load(file: File) {
    try {
      if (file.size > 2000000) throw Error('Use um arquivo de até 2 MB.');
      receive(
        /\.zip$/i.test(file.name)
          ? readProject(new Uint8Array(await file.arrayBuffer()))
          : await file.text(),
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Arquivo inválido.');
    }
  }

  return (
    <Modal title="Meus dados" closeModal={closeModal}>
      {reset ? (
        <div>
          <h3>Apagar sua jornada?</h3>
          <p>
            As respostas, opções e relatórios serão removidos deste navegador.
            Salve um backup se quiser recuperá-los depois.
          </p>
          <div className="end">
            <button className="btn secondary" onClick={() => setReset(false)}>
              Cancelar
            </button>
            <button className="btn red" onClick={() => apply(fresh())}>
              Apagar tudo
            </button>
          </div>
        </div>
      ) : result ? (
        <div className="stack">
          <h3>Confirmar importação</h3>
          <p>
            {result.replace
              ? 'O backup substituirá toda a jornada deste navegador.'
              : 'As etapas identificadas serão atualizadas. Registros com os mesmos códigos podem ser substituídos.'}
          </p>
          {result.sections.length > 0 && (
            <b>
              {result.sections.map((i) => JOURNEY_STEPS[i].title).join(' · ')}
            </b>
          )}
          <div className="callout">
            <b>Após importar</b>
            <p>
              {result.j.done.length} de {JOURNEY_STEPS.length} etapas concluídas
              ·{' '}
              {result.j.courses.length} cursos · {result.j.campuses.length}{' '}
              opções
            </p>
            {result.j.profile.original && (
              <p>{result.j.profile.original.slice(0, 230)}…</p>
            )}
          </div>
          {!empty && (
            <button
              className="text-btn self-start"
              onClick={() =>
                download(
                  'SODU-backup-' + day() + '.json',
                  JSON.stringify(j, null, 2),
                )
              }
            >
              Guardar backup atual antes de importar
            </button>
          )}
          <div className="end">
            <button
              className="btn secondary"
              onClick={() => setResult(undefined)}
            >
              Cancelar
            </button>
            <button className="btn primary" onClick={() => apply(result.j)}>
              Confirmar importação
            </button>
          </div>
        </div>
      ) : (
        <div className="stack">
          <div className="callout">
            <span className="flex gap-2 items-center">
              <ShieldCheck size={19} />
              <b>Armazenamento local</b>
            </span>
            <p>
              Seu progresso fica apenas neste navegador. Baixe um backup antes
              de limpar os dados do site ou trocar de dispositivo.
            </p>
          </div>
          <div>
            <h3>Importar dados</h3>
            <p className="muted mt-1 mb-4">
              Escolha o ZIP original do SODU, uma ficha de perfil em Markdown,
              um painel YAML ou um backup JSON. Até 2 MB.
            </p>
            <input
              type="file"
              className="hidden"
              ref={file}
              accept=".json,.zip,.yaml,.yml,.md,.txt"
              aria-label="Selecionar arquivo"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void load(f);
                e.target.value = '';
              }}
            />
            <button
              className="btn primary"
              onClick={() => file.current?.click()}
            >
              <FileUp size={18} />
              Importar arquivo
            </button>
          </div>
          <div>
            <h3>Exportar dados</h3>
            <p className="muted mt-1 mb-4">
              O backup completo permite retomar a jornada. O painel serve para
              usar as respostas com os roteiros do SODU.
            </p>
            <div className="flex gap-3 flex-wrap">
              <button
                className="btn secondary"
                disabled={empty}
                onClick={() =>
                  download(
                    'SODU-backup-' + day() + '.json',
                    JSON.stringify(j, null, 2),
                  )
                }
              >
                <Download size={17} />
                Backup completo
              </button>
              <button
                className="btn secondary"
                disabled={empty}
                onClick={() => download('SODU-painel.yaml', panel(j))}
              >
                <Download size={17} />
                Painel YAML
              </button>
            </div>
          </div>
          <button
            disabled={empty}
            className="text-btn danger self-start"
            onClick={() => setReset(true)}
          >
            <Trash2 size={17} />
            Apagar jornada
          </button>
          {message && (
            <p className="error" role="alert">
              {message}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
};

export default DataModal;
