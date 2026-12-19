import {
  BookOpen,
  Calendar,
  Landmark,
  Scale,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export type JourneyStepId =
  'profile' | 'courses' | 'universities' | 'costs' | 'admission' | 'decision';

export interface JourneyStep {
  id: JourneyStepId;
  order: number;
  label: string;
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
  theme: string;
}

// A posição de cada etapa corresponde ao índice usado no domínio e nos backups.
const steps: readonly Omit<JourneyStep, 'order' | 'label' | 'href'>[] = [
  {
    id: 'profile',
    title: 'Perfil pessoal',
    description: 'Converse com a IA sobre seus interesses e prioridades.',
    icon: User,
    theme: 'theme0',
  },
  {
    id: 'courses',
    title: 'Cursos e carreiras',
    description: 'Revise os cursos sugeridos e as carreiras que eles oferecem.',
    icon: BookOpen,
    theme: 'theme1',
  },
  {
    id: 'universities',
    title: 'Universidades',
    description: 'Compare os cursos e campi encontrados pela IA.',
    icon: Landmark,
    theme: 'theme2',
  },
  {
    id: 'costs',
    title: 'Custos e rotina',
    description:
      'Estime os gastos e veja como seria sua semana em cada cidade.',
    icon: Wallet,
    theme: 'theme3',
  },
  {
    id: 'admission',
    title: 'Estratégia de ingresso',
    description:
      'Confira os processos seletivos, as notas e os prazos de inscrição.',
    icon: Calendar,
    theme: 'theme4',
  },
  {
    id: 'decision',
    title: 'Decisão final',
    description: 'Pese os critérios e descubra quais opções combinam com você.',
    icon: Scale,
    theme: 'theme5',
  },
];

// Single Source of Truth
export const JOURNEY_STEPS: readonly JourneyStep[] = steps.map((step, i) => {
  const order = i + 1;
  return {
    ...step,
    order,
    label: 'ETAPA ' + String(order).padStart(2, '0'),
    href: '#etapa/' + order,
  };
});
