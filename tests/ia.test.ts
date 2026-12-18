import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { courseSchema, fresh, hasAnswer, parseBackup } from '../src/domain/model.ts'
import { guides, makePrompt, correction } from '../src/domain/prompts.ts'
import { importData } from '../src/domain/import.ts'
import { panel, report } from '../src/domain/export.ts'
import { roots } from '../src/domain/protocol.ts'

function journey(steps: number) {
  return guides.slice(0, steps).reduce((j, guide, i) => importData(guide.example, j, i).j, fresh())
}
test('os seis exemplos exibidos no site geram uma jornada completa em Markdown', () => {
  const j = journey(6)
  assert.deepEqual(j.done, [0, 1, 2, 3, 4, 5])
  assert.equal(j.profile.city, 'Recife/PE')
  assert.equal(j.campuses[0].courseId, j.courses[0].id)
  assert.equal(j.campuses[0].cost.importedTime, '18 h')
  assert.equal(j.campuses[0].routes[0].fee, '80')
  assert.match(j.recommendation, /horários/)
  assert.equal(j.choice, '')
  assert.ok(guides.every((_, i) => hasAnswer(j, i)))
})
test('o prompt leva os dados revisados, pode omitir o contexto e não é aceito como resposta', () => {
  const j = journey(2)
  j.courses[0].name = 'Comunicação Visual'
  j.profile.city = 'Natal/RN'
  j.profile.date = '2026-02-04'
  const prompt = makePrompt('Roteiro', j, 2)
  assert.match(prompt, /nome: Comunicação Visual/)
  assert.match(prompt, /Natal\/RN/)
  assert.doesNotMatch(prompt, /nome: Design/)
  assert.doesNotMatch(makePrompt('Roteiro', j, 2, false), /Natal|Comunicação Visual/)
  const restored = importData(panel(j), fresh()).j
  assert.equal(restored.profile.city, j.profile.city)
  for (const [i, root] of roots.entries()) {
    const template = readFileSync(
      new URL('../src/prompts/' + (i + 1) + '.md', import.meta.url),
      'utf8',
    )
    const generated = makePrompt(template, j, i)
    assert.throws(() => importData(generated, j, i), /colou o prompt/)
    assert.ok(correction(i).includes(root))
    assert.equal((generated.match(/^```/gm) ?? []).length % 2, 0)
  }
})
test('ficha em YAML aceita um bloco literal sem título repetido e campos de perfil', () => {
  const raw =
    'FICHA_PERFIL_SODU_V1: |\n  - Cidade: Olinda/PE\n  - Ingresso: 2027\n  - Orçamento mensal: R$ 1.200,00'
  const j = importData(raw, fresh(), 0).j
  assert.equal(j.profile.city, 'Olinda/PE')
  assert.equal(j.profile.ceiling, '1200,00')
  assert.equal(j.profile.year, '2027')
})
test('tabelas copiadas de um chat e listas estruturadas recebem códigos ligados ao curso', () => {
  const j = importData(
    '## Cursos sugeridos\n- **Design** (Bacharelado)\n- **Artes Visuais**',
    fresh(),
    1,
  ).j
  assert.deepEqual(
    j.courses.map((c) => c.name),
    ['Design', 'Artes Visuais'],
  )
  assert.equal(j.courses[0].degree, 'Bacharelado')
  const result = importData(
    'Universidade\tCampus\tCurso\tDuração\nInstituição A\tCentro\tArtes Visuais\t4 anos',
    j,
    2,
  )
  assert.equal(result.j.campuses[0].id, 'ALT-01')
  assert.equal(result.j.campuses[0].semesters, '8')
  assert.equal(result.j.campuses[0].courseId, 'CUR-02')
  assert.equal(j.campuses.length, 0)
})
test('o YAML final tem prioridade sobre a tabela provisória e pode ser conferido depois', () => {
  const raw =
    guides[1].example +
    '\n\n```yaml\nHANDOFF_MODULO_02:\n  cursos_selecionados:\n    - id: CUR-03\n      nome: Arquitetura\n```\nFim.'
  const j = importData(raw, fresh(), 1).j
  assert.deepEqual(
    j.courses.map((c) => c.name),
    ['Arquitetura'],
  )
  assert.equal(j.originals[1], raw)
  assert.ok(report(j, 1).endsWith(raw))
  assert.ok(!report(j, 1, false).includes('HANDOFF_MODULO_02'))
})
test('erros de etapa, sintaxe e modelo vazio preservam o resultado anterior', () => {
  const j = journey(3)
  const before = structuredClone(j)
  assert.throws(() => importData('HANDOFF_MODULO_02:\n  cursos_selecionados: [', j, 1), /YAML/)
  assert.throws(
    () => importData('HANDOFF_MODULO_02:\n  cursos_selecionados: []', j, 1),
    /modelo em branco/,
  )
  assert.throws(
    () => importData('HANDOFF_MODULO_02:\n  cursos_selecionados: [Artes]', j, 2),
    /Cursos e carreiras/,
  )
  assert.throws(
    () => importData('Acho que você vai gostar destas opções.', j, 2),
    /resultado estruturado/,
  )
  assert.throws(
    () => importData('cursos: [{id: CUR-01, nome: Design}, {id: CUR-01, nome: Música}]', j, 1),
    /mais de uma vez/,
  )
  assert.deepEqual(j, before)
})
test('um backup manual antigo serve de contexto e permanece pendente até a resposta', () => {
  const old = fresh()
  old.courses.push(courseSchema.parse({ id: 'CUR-03', name: 'Artes' }))
  old.done = [1]
  const j = parseBackup(old)
  assert.deepEqual(j.done, [])
  assert.ok(makePrompt('Roteiro', j, 1).includes('Artes'))
  const updated = importData('cursos: [Artes]', j, 1).j
  assert.deepEqual(updated.done, [1])
  assert.equal(updated.courses.length, 1)
  assert.equal(updated.courses[0].id, 'CUR-03')
})
test('várias vias de ingresso por opção mantêm a data e a taxa brasileira', () => {
  const j = journey(3)
  const result = importData(
    '| Alternativa | Processo | Prazo | Taxa |\n|---|---|---|---|\n| ALT-01 | Seleção 1 | 20/12/2026 | R$ 80,50 |\n| ALT-01 | Seleção 2 | 02/01/2027 | 0 |',
    j,
    4,
  )
  const [first, second] = result.j.campuses[0].routes
  assert.notEqual(first.id, second.id)
  assert.equal(first.fee, '80,50')
  assert.equal(second.fee, '0')
  assert.equal(second.date, '2027-01-02')
})
