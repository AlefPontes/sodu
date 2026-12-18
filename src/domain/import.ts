import { stringify } from 'yaml'
import { unzipSync, strFromU8 } from 'fflate'
import {
  complete,
  courseSchema,
  campusSchema,
  fresh,
  nextId,
  parseBackup,
  routeSchema,
  modes,
  criteria,
  incomplete,
} from './model.ts'
import type { Journey } from './model.ts'
import { roots } from './protocol.ts'
import { decodeAnswer } from './answers.ts'

type Dict = Record<string, unknown>
const obj = (v: unknown): Dict =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Dict) : {}
const arr = (v: unknown) => (Array.isArray(v) ? v.map(obj) : [])
const s = (v: unknown): string =>
  Array.isArray(v)
    ? v.map(s).join('\n')
    : typeof v === 'string' || typeof v === 'number'
      ? String(v).trim()
      : ''
const number = (v: unknown) => {
  const n = s(v)
    .replace(/^R\$\s*/i, '')
    .replace(/\.(?=\d{3}(?:[.,]|$))/g, '')
  return /^\d{1,9}([.,]\d{1,2})?$/.test(n) ? n : ''
}
const meaningful = (v: unknown) => (s(v) === '—' ? '' : s(v))
const clean = (t: string) =>
  t
    .replace(/^\uFEFF/, '')
    .replace(/\r/g, '')
    .trim()
export function readProject(bytes: Uint8Array) {
  let total = 0
  const files = unzipSync(bytes, {
    filter: (f) => {
      if (!/(^|\/)workspace\/execucoes\/[^/]+\.(yaml|yml|md)$/i.test(f.name)) return false
      total += f.originalSize
      if (total > 2000000) throw Error('Os relatórios excedem 2 MB.')
      return true
    },
  })
  const names = Object.keys(files)
  const panels = names.filter((n) => /\.ya?ml$/i.test(n))
  if (panels.length > 1)
    throw Error('Há mais de um painel. Importe o arquivo YAML desejado separadamente.')
  const name = panels[0] ?? names.find((n) => /perfil.*\.md$/i.test(n))
  if (!name) throw Error('O ZIP não contém um painel ou ficha na pasta de execuções do SODU.')
  return strFromU8(files[name])
}
function applySection(j: Journey, i: number, value: unknown) {
  const data = obj(value)
  const alts = arr(data.alternativas)
  if (i === 0) {
    const body =
      s(value) ||
      (Object.keys(data).length
        ? '# ' +
          roots[0] +
          '\n' +
          Object.entries(data)
            .map(([k, v]) => '- ' + k.replaceAll('_', ' ') + ' — ' + (s(v) || stringify(v)))
            .join('\n')
        : '')
    const original = body.includes(roots[0]) ? body : '# ' + roots[0] + '\n' + body
    if (original.length < 40 || !body.trim()) return false
    const year = original.match(/Horizonte de ingresso[^\n\d]*(20\d\d(?:[.-][12])?)/i)?.[1] || ''
    const city =
      original.match(
        /(?:Mora em|Reside em|Cidade — \[DECLARADO\]) +([\p{L} .'-]{2,50}[/,] *[A-Z]{2})\b/u,
      )?.[1] || ''
    const normalized = original
      .split('## Atualização pelo estudante')
      .reverse()
      .join('\n')
      .replace(/\*/g, '')
    const content = (re: RegExp) => normalized.match(re)?.[1]?.trim() || ''
    const parsedCity = content(
      /(?:^|\n)\s*[-•]?\s*(?:\[DECLARADO\]\s*)?Cidade(?:\s*(?:e estado|\/UF|de origem))?\s*[:—-]\s*(?:\[DECLARADO\]\s*)?([^\n]+)/i,
    )
    const parsedYear = content(/(?:ingresso|ano alvo)[^\n\d]*(20\d\d(?:[.-][12])?)/i)
    const ceiling = number(
      content(
        /(?:limite mensal|teto mensal|teto obrigatório|orçamento mensal|orcamento mensal)\s*[:—-]\s*(?:\[DECLARADO\]\s*)?(?:R\$\s*)?([\d.,]+)/i,
      ),
    )
    j.profile = {
      ...fresh().profile,
      original,
      year: parsedYear || year,
      city: parsedCity || city,
      ceiling,
      strict: !!ceiling && /teto obrigatório/i.test(normalized),
    }
    j.profileStep = 2
  }
  if (i === 1) {
    const courses = arr(data.cursos_selecionados).filter((c) => s(c.nome))
    if (!courses.length) return false
    for (const x of courses) {
      const c = courseSchema.parse({
        id: x.id,
        name: x.nome,
        degree: s(x.grau_esperado),
        status: s(x.status),
        subjects: s(x.criterios_curriculares_chave),
        risks: s(x.riscos_a_checar_no_campus),
        careers: s(x.carreiras),
        test: s(x.experimento),
      })
      const old = j.courses.find((v) => v.id === c.id)
      if (
        old &&
        old.name.toLowerCase() !== c.name.toLowerCase() &&
        j.campuses.some((a) => a.courseId === c.id)
      )
        throw Error(c.id + ' já identifica outro curso vinculado a um campus.')
      if (old) Object.assign(old, c)
      else j.courses.push(c)
    }
    j.doubts = s(data.duvidas_ainda_abertas)
  }
  if (i === 2) {
    if (!alts.some((a) => s(a.universidade))) return false
    for (const x of alts) {
      if (!s(x.universidade)) continue
      const ref = s(x.curso_id_ref)
      const standalone = !ref || ref === 'AVULSO'
      let c = j.courses.find((c) =>
        standalone ? c.name.toLowerCase() === s(x.curso).toLowerCase() : c.id === ref,
      )
      if (!c) {
        if (!s(x.curso)) throw Error('O curso de ' + s(x.id) + ' não foi identificado.')
        c = courseSchema.parse({
          id: standalone ? nextId(j.courses, 'CUR') : ref,
          name: s(x.curso),
          degree: s(x.grau),
          status: 'Exploratório',
        })
        j.courses.push(c)
      }
      const old = j.campuses.find((a) => a.id === x.id)
      if (
        old &&
        (old.courseId !== c.id ||
          old.name !== s(x.universidade) ||
          old.campus !== s(x.campus) ||
          old.shift !== s(x.turno) ||
          old.format !== s(x.modalidade))
      )
        throw Error(
          s(x.id) + ' já corresponde a outra oferta. Confira os códigos antes de importar.',
        )
      const a = campusSchema.parse({
        ...old,
        id: x.id,
        courseId: c.id,
        name: s(x.universidade),
        campus: s(x.campus),
        city: s(x.cidade_uf),
        shift: s(x.turno),
        format: s(x.modalidade),
        semesters: number(x.duracao_padrao_semestres),
        academic: s(x.faixa_academica),
        professional: s(x.faixa_profissional),
        evidence: s(x.cobertura_evidencias),
        opportunities: s(x.diferenciais_exclusivos),
        issues: s(x.riscos_academicos_identificados),
        source: s(x.fontes),
      })
      if (old) Object.assign(old, a)
      else j.campuses.push(a)
    }
  }
  if (i === 3 || i === 4) {
    if (
      !alts.length ||
      alts.every(
        (x) =>
          s(x.custo_mensal_realista_garantido_brl).includes('R$ X') ||
          arr(x.rotas_ingresso).some((r) => s(r.processo).startsWith('[')),
      )
    )
      return false
    if (
      i === 3 &&
      !alts.some(
        (x) =>
          meaningful(x.custo_mensal_realista_garantido_brl) ||
          meaningful(x.custo_total_graduacao_realista_brl) ||
          meaningful(x.horas_livres_semanais_estimadas) ||
          Object.values(obj(x.detalhes)).some(Boolean),
      )
    )
      return false
    if (
      i === 4 &&
      !alts.some((x) => arr(x.rotas_ingresso).some((r) => s(r.processo))) &&
      !s(data.dependencias_criticas_pos_resultado)
    )
      return false
    if (i === 4) {
      j.profile.year = s(data.ingresso_alvo) || j.profile.year
      j.category = s(data.modalidade_principal)
      j.basis = s(data.base_notas)
      j.plan = s(data.dependencias_criticas_pos_resultado)
    }
    for (const x of alts) {
      const a = j.campuses.find((a) => a.id === x.id)
      if (!a)
        throw Error(
          'Campus ' +
            s(x.id) +
            ' não encontrado. Importe primeiro a etapa de universidades com os mesmos códigos.',
        )
      if (i === 3) {
        a.cost = campusSchema.shape.cost.parse({
          ...Object.fromEntries(Object.entries(obj(x.detalhes)).map(([k, v]) => [k, s(v)])),
          importedCost: meaningful(x.custo_mensal_realista_garantido_brl),
          importedTotal: meaningful(x.custo_total_graduacao_realista_brl),
          importedTime: number(x.horas_livres_semanais_estimadas)
            ? number(x.horas_livres_semanais_estimadas) + ' h'
            : meaningful(x.horas_livres_semanais_estimadas),
          initial: number(x.custo_inicial_mudanca_brl),
          importedStatus: s(x.status_restricao_financeira),
          notes: s(x.principais_riscos_pessoais_financeiros) || s(obj(x.detalhes).notes),
          origin: s(x.origem_horarios) || s(obj(x.detalhes).origin),
        })
      } else {
        a.routes = arr(x.rotas_ingresso).map((r) =>
          routeSchema.parse({
            id: s(r.rota_id),
            name: s(r.processo),
            status: s(r.status_edital),
            date: s(r.data_prova_ou_inscricao),
            fee: number(r.custo_inscricao_brl),
            score: number(r.nota_candidato_central),
            cutoff: number(r.corte_primeira_chamada_ref),
            last: number(r.ultimo_convocado_ref),
            eligibility: s(r.elegibilidade),
            min: s(r.nota_minima_atendida),
            event: s(r.evento),
            details: s(r.fonte),
            action: s(r.acao),
            competition: s(r.competitividade),
          }),
        )
      }
    }
  }
  if (i === 5) {
    if (!modes.some((m) => m === s(data.enquadramento))) return false
    const ranking = obj(data.ranking_ou_empates)
    const describePick = (label: string, v: unknown) => {
      if (!s(v)) return ''
      const found = j.campuses.find((a) => a.id === s(v))
      return (
        label +
        ' · ' +
        (found ? [found.name, found.campus, s(v)].filter(Boolean).join(' · ') : s(v))
      )
    }
    j.recommendation =
      s(data.recomendacao) ||
      [
        describePick('Opção mais robusta', ranking.opcao_mais_robusta),
        describePick('Melhor custo-benefício', ranking.melhor_custo_beneficio),
        s(ranking.empates_tecnicos),
      ]
        .filter(Boolean)
        .join('\n')
    if (
      !j.recommendation &&
      !s(data.status_decisao) &&
      !s(data.gatilhos_para_reexecutar_m06) &&
      !arr(data.avaliacoes).length &&
      !s(data.escolha_do_estudante)
    )
      return false
    j.frame = data.enquadramento as Journey['frame']
    j.resolution = s(data.status_decisao)
    j.choice = s(data.escolha_do_estudante)
    j.next = s(data.gatilhos_para_reexecutar_m06)
    const weights = arr(data.criterios_e_pesos_base)
    if (weights.length === 6 && weights.every((w, k) => w.criterio === criteria[k]))
      j.weights = weights.map((w) => Number(w.peso_pct))
    if (j.weights.reduce((x, y) => x + y, 0) === 0)
      throw Error('Os pesos da decisão não podem ser todos zero.')
    for (const row of [...arr(data.avaliacoes), ...arr(data.eliminadas_restricao_absoluta)]) {
      const a = j.campuses.find((c) => c.id === row.id)
      if (!a) throw Error('A opção ' + s(row.id) + ' não existe na sua jornada.')
      if (row.notas) {
        a.ratings = campusSchema.shape.ratings.parse(row.notas)
        a.grounds = s(row.justificativas)
      }
      if (row.restricao_violada) {
        a.blocked = s(row.restricao_violada)
        a.returnIf = s(row.condicao_retorno)
      }
    }
  }
  j.done = complete(j, i)
  return true
}

export function importData(text: string, previous: Journey, step?: number) {
  const raw = clean(text)
  if (raw.length > 2000000) throw Error('O tamanho máximo é 2 MB.')
  if (raw.startsWith('{') && step === undefined) {
    return { j: parseBackup(JSON.parse(raw)), sections: [] as number[], replace: true }
  }
  const { data: payload, normalize } = decodeAnswer(raw, step)
  const j = structuredClone(previous)
  const sections: number[] = []
  roots.forEach((key, i) => {
    if (
      (step === undefined || step === i) &&
      payload[key] != null &&
      applySection(j, i, normalize(i, j))
    ) {
      sections.push(i)
      if (i === 0) j.originals[0] = j.profile.original
      else
        j.originals[i] =
          Object.keys(payload).length === 1 ? raw : stringify({ [key]: payload[key] })
    }
  })
  if (!sections.length)
    throw Error('O conteúdo não corresponde à etapa ou contém apenas o modelo em branco.')
  if (!sections.includes(5)) j.done = incomplete(j, 5)
  if (sections.includes(2)) j.done = j.done.filter((i) => i < 3 || sections.includes(i))
  return { j: parseBackup(j), sections, replace: false }
}
