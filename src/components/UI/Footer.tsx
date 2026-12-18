import { MonitorCheck } from 'lucide-react';

interface FooterProps {
  saved: boolean;
}

const Footer = ({ saved }: FooterProps) => {
  return (
    <footer className="wrap">
      <span>SODU · Sistema de Orientação e Decisão Universitária</span>
      <span>
        <MonitorCheck size={16} />
        {saved
          ? 'Dados salvos neste navegador'
          : 'Salvamento local indisponível'}
      </span>
    </footer>
  );
};

export default Footer;
