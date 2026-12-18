import { ChevronDown, CircleHelp, Database } from 'lucide-react';
import type { Section } from '../../domain/model';

interface HeaderProps {
  page: string;
  open: (m: 'help' | 'data') => void; // FORMA MAIS FEIA DE TIPAR UM MODAL JÁ VISTA NA FACE DA TERRA
  sections: Section[];
}

const Header = ({ open, page, sections }: HeaderProps) => {
  return (
    <header className="site-header">
      <div className="wrap top">
        <a href="#jornada" className="brand">
          {' '}
          {/* TODO: Substituir o #jornada por um parâmetro soft coded */}
          <img width="42" height="40" src="/sodu.svg" alt="" />
          SODU
        </a>
        <nav>
          {sections.map(({ name, id, Symbol }: Section) => {
            return (
              <a
                key={name}
                href={'#' + id}
                aria-current={page === id ? 'page' : undefined}
              >
                <Symbol size={19} />
                {name}
              </a>
            );
          })}
        </nav>
        <div className="tools">
          <button
            className="icon help"
            title="Como funciona"
            aria-label="Como funciona"
            onClick={() => open('help')}
          >
            <CircleHelp size={22} />
          </button>
          <button className="btn secondary data" onClick={() => open('data')}>
            <Database size={17} />
            Meus dados
            <ChevronDown size={16} />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
