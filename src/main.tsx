import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ChartColumn, CheckCircle2, Files, Map } from 'lucide-react';
import { complete, fresh, hasAnswer, parseBackup } from './domain/model';
import type { Journey, Section } from './domain/model';
import { AIStage } from './components/AIStage';

import { Comparison, Reports } from './components/Decision';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/lora';
import './style.css';
import Footer from './components/UI/Footer';
import Header from './components/UI/Header';
import HelpModal from './components/Modals/HelpModal';
import DataModal from './components/Modals/DataModal';
import Home from './components/UI/Home';
import { JOURNEY_STEPS } from './components/UI/Steps/journeySteps';
import { go } from './components/UI';

const headerSections: Section[] = [
  { name: 'Minha jornada', id: 'jornada', Symbol: Map },
  { name: 'Comparativo', id: 'comparativo', Symbol: ChartColumn },
  { name: 'Relatórios', id: 'relatorios', Symbol: Files },
];

function route() {
  return location.hash.slice(1) || 'jornada';
}

const key = 'sodu.jornada.v1';

function read() {
  try {
    const raw = localStorage.getItem(key);
    return { j: raw ? parseBackup(JSON.parse(raw)) : fresh(), error: false };
  } catch {
    return { j: fresh(), error: true };
  }
}

const initial = read();

function App() {
  const [j, setJ] = useState(initial.j);
  const [page, setPage] = useState(route);
  const [modal, setOpenModal] = useState<null | 'data' | 'help'>(null);
  const [saved, setSaved] = useState(!initial.error);
  const [notification, setNotification] = useState('');

  const step = JOURNEY_STEPS.findIndex(({ href }) => href === '#' + page);

  const close = () => setOpenModal(null);

  useEffect(() => {
    function change() {
      setPage(route());
      close();
      window.scrollTo(0, 0);
    }

    window.addEventListener('hashchange', change);
    window.addEventListener('storage', sync);

    return () => {
      window.removeEventListener('hashchange', change);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    document.title =
      'SODU · ' +
      (JOURNEY_STEPS[step]?.title ??
        (page === 'comparativo'
          ? 'Comparativo'
          : page === 'relatorios'
            ? 'Relatórios'
            : 'Minha jornada'));
  }, [page, step]);

  useEffect(() => {
    if (notification) {
      const t = setTimeout(() => setNotification(''), 3200);
      return () => clearTimeout(t);
    }
  }, [notification]);

  function save(next: Journey, replace = false) {
    setJ(next);
    if (initial.error && !replace) return;
    try {
      localStorage.setItem(key, JSON.stringify(next));
      initial.error = false;
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }

  function confirm(data: Journey, advance: boolean) {
    if (!hasAnswer(data, step)) return;
    const done = complete(data, step).filter((i) => hasAnswer(data, i));
    save({ ...data, done });
    const next = JOURNEY_STEPS.findIndex(
      (_, i) => i > step && !done.includes(i),
    );
    if (!advance) location.hash = 'jornada';
    else if (
      step === JOURNEY_STEPS.length - 1 ||
      done.length === JOURNEY_STEPS.length
    )
      location.hash = 'relatorios';
    else if (next < 0) location.hash = 'jornada';
    else go(next);
    setNotification(JOURNEY_STEPS[step].title + ' · resultado salvo');
  }

  function apply(next: Journey) {
    save(next, true);
    close();
    setNotification(
      next.done.length ? 'Dados importados' : 'Jornada atualizada',
    );
    location.hash = 'jornada';
    window.scrollTo(0, 0);
  }

  function sync(e: StorageEvent) {
    if (e.key === key) {
      const next = read();
      setSaved(!next.error);
      if (!next.error) setJ(next.j);
    }
  }

  return (
    <>
      <Header
        page={step >= 0 ? 'jornada' : page}
        open={setOpenModal}
        sections={headerSections}
      />

      {!saved && (
        <div className="wrap error" role="alert">
          O navegador não conseguiu ler ou salvar a jornada. Baixe um backup em
          “Meus dados” antes de sair.
        </div>
      )}

      <main className={'wrap ' + (step >= 0 ? 'editor' : '')}>
        {step >= 0 ? (
          <AIStage key={step} step={step} j={j} confirm={confirm} />
        ) : page === 'comparativo' ? (
          <Comparison j={j} />
        ) : page === 'relatorios' ? (
          <Reports j={j} />
        ) : (
          <Home
            j={j}
            update={(delta) => save({ ...j, ...delta })}
            help={() => setOpenModal('help')}
          />
        )}
      </main>

      <Footer saved={saved} />

      {
        modal === 'help' ? (
          <HelpModal closeModal={close} />
        ) : (
          modal && <DataModal j={j} closeModal={close} apply={apply} />
        ) // Estrutura tenebrosa de modais
      }
      {notification && (
        <div role="status" className="toast">
          <CheckCircle2 size={19} />
          {notification}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
