import { Sparkles } from 'lucide-react';

interface HeroProps {
  next: number;
  inProgress: boolean;
  openHelpModal: () => void;
  go: (i: number) => void;
}

const Hero = ({ next, inProgress, openHelpModal, go }: HeroProps) => {
  return (
    <section className="hero">
      <div>
        <h1>Minha jornada</h1>
        <p>Escolha seu curso e universidade com ajuda da IA.</p>
        <div className="hero-buttons">
          <button
            className="btn primary cta"
            onClick={
              () => (next === -1 ? (location.hash = 'relatorios') : go(next)) // LAS MAIORES GAMBIARRAS DE DOS MILE DEZ
            }
          >
            <Sparkles size={20} />
            {next === -1
              ? 'Ver relatórios'
              : inProgress
                ? 'Continuar jornada'
                : 'Começar com IA'}
          </button>
          <button className="text-btn" onClick={openHelpModal}>
            Como funciona
          </button>
        </div>
      </div>
    </section>
  );
};

export default Hero;
