import { z } from 'zod';

export const titles = [
  'Perfil pessoal',
  'Cursos e carreiras',
  'Universidades',
  'Custos e rotina',
  'Estratégia de ingresso',
  'Decisão final',
];

export interface Module {
  title: string;
  description: string;
  icon: any;
}

export interface Section {
  name: string;
  id: string;
  Symbol: any; // Buscar o tipo de Symbol para substituir any (é um símbolo do lucide-react)
}

export const criteria = [
  'Afinidade com o curso',
  'Qualidade acadêmica',
  'Oportunidades profissionais',
  'Custo e orçamento',
  'Rotina e qualidade de vida',
  'Flexibilidade de carreira',
];
export const moneyFields = {
  rent: 'Moradia e contas',
  food: 'Alimentação',
  transport: 'Transporte',
  other: 'Outras despesas',
};
export const timeFields = {
  sleep: 'Sono',
  classes: 'Aulas',
  study: 'Estudo individual',
  commute: 'Deslocamentos',
  work: 'Trabalho e estágio',
  chores: 'Refeições e cuidados',
};
export const modes = ['PREFERENCIA', 'PORTFOLIO', 'MATRICULA'] as const;
export const frames = [
  'Onde prefiro estudar?',
  'Onde vale a pena me inscrever?',
  'Em qual vaga me matricular?',
];
const str = z.string().default('');
const number = z
  .string()
  .regex(/^(?:\d{1,9}(?:[.,]\d{0,2})?)?$/)
  .default('');
const keys = z.array(z.string()).default([]);
const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const profile = z.object({
  date: str,
  year: str,
  city: str,
  move: str,
  support: str,
  ceiling: number,
  strict: z.boolean().default(false),
  interests: str,
  academic: str,
  career: str,
  routine: str,
  priorities: keys,
  limits: str,
  doubts: str,
  original: str,
});
export const courseSchema = z.object({
  id,
  name: z.string().trim().min(1),
  degree: str,
  status: str,
  subjects: str,
  risks: str,
  careers: str,
  test: str,
});
export const routeSchema = z.object({
  id,
  name: z.string().trim().min(1),
  status: str,
  date: str,
  event: str,
  fee: number,
  eligibility: str,
  min: str,
  score: number,
  cutoff: number,
  last: number,
  details: str,
  action: str,
  competition: str,
});
const costs = z.object({
  rent: number,
  food: number,
  transport: number,
  other: number,
  aid: number,
  conditional: number,
  initial: number,
  sleep: number,
  classes: number,
  study: number,
  commute: number,
  work: number,
  chores: number,
  notes: str,
  origin: str,
  importedCost: str,
  importedTotal: str,
  importedTime: str,
  importedStatus: str,
});
export const campusSchema = z.object({
  id,
  courseId: id,
  name: z.string().trim().min(1),
  campus: str,
  city: str,
  shift: str,
  format: str,
  semesters: number,
  academic: str,
  professional: str,
  evidence: str,
  opportunities: str,
  issues: str,
  source: str,
  cost: costs.prefault({}),
  routes: z.array(routeSchema).default([]),
  ratings: z
    .array(z.number().min(0).max(100).nullable())
    .length(6)
    .default([null, null, null, null, null, null]),
  grounds: str,
  blocked: str,
  returnIf: str,
});
const journeySchema = z.object({
  version: z.literal(1),
  profile: profile.prefault({}),
  profileStep: z.number().int().min(0).max(2).default(0),
  courses: z.array(courseSchema).default([]),
  campuses: z.array(campusSchema).default([]),
  doubts: str,
  category: str,
  basis: str,
  plan: str,
  weights: z
    .array(z.number().min(0).max(100))
    .length(6)
    .default([25, 20, 20, 15, 15, 5]),
  frame: z.enum(modes).default('PREFERENCIA'),
  choice: str,
  resolution: str,
  recommendation: str,
  next: str,
  done: z.array(z.number().int().min(0).max(5)).default([]),
  originals: z.record(z.string(), z.string()).default({}),
  view: z.enum(['grid', 'list']).default('grid'),
});
export type Journey = z.infer<typeof journeySchema>;
export type Campus = z.infer<typeof campusSchema>;
export type Course = z.infer<typeof courseSchema>;
export type Cost = z.infer<typeof costs>;
export type Route = z.infer<typeof routeSchema>;
export type Profile = z.infer<typeof profile>;
export type Update = (delta: Partial<Journey>) => void;
export interface EditorProps {
  j: Journey;
  update: Update;
}
export const fresh = () => journeySchema.parse({ version: 1 });
export const pad = (i: number) => String(i).padStart(2, '0');
export function nextId(rows: { id: string }[], prefix: string) {
  let i = 1;
  while (rows.some((r) => r.id === prefix + '-' + pad(i))) i++;
  return prefix + '-' + pad(i);
}
export function courseName(j: Journey, a: Campus) {
  return j.courses.find((c) => c.id === a.courseId)?.name ?? 'Curso avulso';
}
export function describe(j: Journey, a: Campus) {
  return [a.name, a.campus || a.city, courseName(j, a), a.shift, a.format]
    .filter(Boolean)
    .join(' · ');
}
export function parseBackup(input: unknown) {
  const j = journeySchema.parse(input);
  const ids = [
    ...j.courses,
    ...j.campuses,
    ...j.campuses.flatMap((a) => a.routes),
  ].map((x) => x.id);
  if (ids.length !== new Set(ids).size)
    throw Error('Há códigos repetidos. Confira os cursos, campi e processos.');
  for (const a of j.campuses) {
    if (!j.courses.some((c) => c.id === a.courseId))
      throw Error('Curso de ' + a.id + ' não encontrado.');
  }
  if (j.choice && !j.campuses.some((a) => a.id === j.choice))
    throw Error('A opção escolhida não está entre os campi.');
  j.done = [...new Set(j.done)].filter((i) => hasAnswer(j, i));
  return j;
}
export function started(j: Journey, i: number) {
  return (
    [
      Object.entries(j.profile).some(
        ([k, v]) => k !== 'date' && (Array.isArray(v) ? v.length : !!v),
      ),
      !!(j.courses.length || j.doubts),
      !!j.campuses.length,
      j.campuses.some((a) => Object.values(a.cost).some(Boolean)),
      !!(
        j.category ||
        j.basis ||
        j.plan ||
        j.campuses.some((a) => a.routes.length)
      ),
      !!(
        j.next ||
        j.resolution ||
        j.choice ||
        j.campuses.some(
          (a) => a.blocked || a.grounds || a.ratings.some((r) => r !== null),
        )
      ),
    ][i] ||
    !!j.originals[i] ||
    j.done.includes(i)
  );
}
// Earlier backups may contain manual-only progress. Keep the records as context,
// but a completed step requires a saved response and its corresponding data.
export function hasAnswer(j: Journey, i: number) {
  if (i === 0) return !!j.profile.original.trim();
  if (!j.originals[i]?.trim()) return false;
  return [
    false,
    j.courses.length > 0,
    j.campuses.length > 0,
    j.campuses.some((a) => Object.values(a.cost).some(Boolean)),
    j.campuses.some((a) => a.routes.length > 0) || !!j.plan,
    !!(
      j.recommendation ||
      j.next ||
      j.resolution ||
      j.choice ||
      j.campuses.some((a) => a.ratings.some((n) => n !== null))
    ),
  ][i];
}
export const complete = (j: Journey, i: number) => [...new Set([...j.done, i])];
export const incomplete = (j: Journey, ...indexes: number[]) =>
  j.done.filter((i) => !indexes.includes(i));
export const readNum = (s: string) => Number(s.replace(',', '.'));
export const round = (n: number) => Math.round(n * 100) / 100;
export const brl = (value: number | null) =>
  value === null
    ? '—'
    : value.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      });
export const decimal = (n: number) => round(n).toLocaleString('pt-BR');
export const day = () => new Date().toLocaleDateString('sv-SE');
export const dateLabel = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split('-').reverse().join('/') : s;
