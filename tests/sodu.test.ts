import test from 'node:test'
import assert from 'node:assert/strict'
import { zipSync, strToU8 } from 'fflate'
import { fresh, courseSchema, campusSchema, routeSchema, parseBackup } from '../src/domain/model.ts'
import {
  competitiveness,
  estimate,
  baseline,
  percentages,
  evaluate,
  ties,
  sensitivity,
} from '../src/domain/logic.ts'
import { panel, profileText } from '../src/domain/export.ts'
import { importData, readProject } from '../src/domain/import.ts'

function fixture() {
  const j = fresh()
  j.courses.push(courseSchema.parse({ id: 'CUR-01', name: 'Computação' }))
  j.campuses = ['A', 'B'].map((name, i) =>
    campusSchema.parse({ id: 'ALT-0' + (i + 1), name, semesters: '8', courseId: 'CUR-01' }),
  )
  return j
}
test('o ZIP original preserva a ficha e ignora exemplos', () => {
  const ficha =
    '# FICHA_PERFIL_SODU_V1\n- Horizonte de ingresso — [DECLARADO] 2027\n- [DECLARADO] Mora em Cidade Nova/BA.'
  const yaml =
    'FICHA_PERFIL_SODU_V1: |\n  ' +
    ficha.replaceAll('\n', '\n  ') +
    '\nHANDOFF_MODULO_02:\n  cursos_selecionados:\n    - id: CUR-01\n      nome: ""'
  const zip = zipSync({
    'SODU/workspace/execucoes/00_PAINEL.yaml': strToU8(yaml),
    'SODU/workspace/templates/modelo.yaml': strToU8('ignorar'),
  })
  const { j } = importData(readProject(zip), fresh())
  assert.deepEqual(j.done, [0])
  assert.equal(j.courses.length, 0)
  assert.equal(j.profile.year, '2027')
  assert.equal(j.profile.city, 'Cidade Nova/BA')
  assert.equal(profileText(j), ficha)
})
test('resposta com relatório inclui o conteúdo extra no próximo painel', () => {
  const raw =
    'Relatório\n\n```yaml\nHANDOFF_MODULO_02:\n  cursos_selecionados:\n    - id: CUR-01\n      nome: Computação\n      material_extra: livro\n```'
  const { j } = importData(raw, fresh(), 1)
  assert.equal(j.courses[0].name, 'Computação')
  assert.equal(j.originals[1], raw)
  assert.match(panel(j), /material_extra: livro/)
  assert.throws(() => importData(raw, j, 2))
})
test('JSON restaura os dados e rejeita referências ausentes e repetidas', () => {
  const j = fixture()
  assert.deepEqual(importData(JSON.stringify(j), fresh()).j, j)
  assert.throws(() => parseBackup({ ...j, courses: [] }))
  assert.throws(() => parseBackup({ ...j, courses: [...j.courses, ...j.courses] }))
  assert.throws(() => parseBackup({ ...j, version: 2 }))
  assert.throws(() => parseBackup({ ...j, weights: [10, 20] }))
})
test('as seis etapas e os códigos sobrevivem à transferência YAML', () => {
  const j = fixture()
  j.profile.interests = 'Criar programas'
  const a = j.campuses[0]
  a.cost.rent = '250,50'
  a.routes = [
    routeSchema.parse({ id: 'ROTA-01A', name: 'Sisu' }),
    routeSchema.parse({ id: 'ROTA-01B', name: 'Vestibular' }),
  ]
  a.ratings[0] = 75
  j.choice = a.id
  const result = importData(panel(j), fresh()).j
  assert.deepEqual(result.done, [0, 1, 2, 3, 4, 5])
  assert.equal(result.campuses[0].cost.rent, '250,50')
  assert.deepEqual(
    result.campuses[0].routes.map((r) => r.id),
    ['ROTA-01A', 'ROTA-01B'],
  )
  assert.equal(result.campuses[0].ratings[0], 75)
  assert.equal(result.choice, 'ALT-01')
})
test('um código de campus desconhecido nunca sobrescreve outra opção', () => {
  const j = fixture()
  assert.throws(() =>
    importData(
      'HANDOFF_MODULO_04:\n  alternativas:\n    - id: ALT-23\n      custo_inicial_mudanca_brl: 500',
      j,
    ),
  )
  assert.equal(j.campuses[0].cost.initial, '')
})
test('os totais separam auxílios garantidos e incertos e verificam o teto', () => {
  const j = fixture(),
    a = j.campuses[0]
  Object.assign(a.cost, {
    rent: '1200',
    food: '500',
    transport: '80',
    other: '20,50',
    aid: '100',
    conditional: '300',
    initial: '250',
  })
  Object.assign(j.profile, { ceiling: '1600', strict: true })
  const e = estimate(j, a)
  assert.equal(e.monthly, 1700.5)
  assert.equal(e.conditional, 1400.5)
  assert.equal(e.total, 81874)
  assert.ok(e.blocked)
  assert.equal(baseline(j).a.id, a.id)
  assert.equal(estimate(j, j.campuses[1]).monthly, null)
})
test('a semana fecha em 168 h, e valores excedentes aparecem negativos', () => {
  const j = fixture(),
    a = j.campuses[0]
  Object.assign(a.cost, {
    sleep: '56',
    classes: '35',
    study: '20',
    commute: '7',
    work: '20',
    chores: '30',
  })
  assert.equal(estimate(j, a).free, 0)
  a.cost.study = '20,5'
  assert.equal(estimate(j, a).free, -0.5)
})
test('elegibilidade e mínimos vêm antes da comparação com o corte', () => {
  const r = routeSchema.parse({ id: 'R', name: 'Teste', score: '850', cutoff: '720' })
  assert.equal(competitiveness(r), 'Verifique os requisitos')
  r.min = 'Risco'
  assert.equal(competitiveness(r), 'Risco de eliminação')
  r.eligibility = 'Não'
  assert.equal(competitiveness(r), 'Fora da modalidade')
})
test('arredondamento preserva 100% e nota ausente vira intervalo', () => {
  for (const weights of [
    [1, 1, 1, 1, 1, 1],
    [50, 70, 0, 13, 9, 1],
    [0, 0, 0, 0, 0, 12],
  ])
    assert.equal(
      percentages(weights).reduce((a, b) => a + b),
      100,
    )
  const j = fixture()
  j.campuses[0].ratings[0] = 75
  const [x] = evaluate(j)
  assert.deepEqual([x.low, x.high], [18.75, 93.75])
  assert.equal(sensitivity(j), null)
})
test('empates incluem 5 pontos, sobreposição e excluem opções inviáveis', () => {
  const j = fixture(),
    [a, b] = j.campuses
  a.ratings.fill(75)
  b.ratings.fill(70)
  assert.equal(ties(j).length, 1)
  b.ratings.fill(69)
  assert.equal(ties(j).length, 0)
  b.ratings[0] = null
  assert.equal(ties(j).length, 1)
  b.blocked = 'Turno incompatível'
  assert.equal(ties(j).length, 0)
})
test('dominância exige objetivos equivalentes e avaliações completas', () => {
  const j = fixture(),
    [a, b] = j.campuses
  a.ratings.fill(75)
  b.ratings.fill(50)
  assert.deepEqual(sensitivity(j)?.pareto, [a])
  assert.equal(sensitivity(j)?.changes.length, 0)
  b.courseId = 'CUR-02'
  assert.equal(sensitivity(j), null)
})
