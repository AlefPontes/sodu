import { parse } from 'yaml'
import { nextId, titles } from './model.ts'
import type { Journey } from './model.ts'
import { roots } from './protocol.ts'

type Row = Record<string, unknown>
const row = (v: unknown): Row => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Row) : {})
const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '')
const tidy = (v: string) =>
  v
    .replace(/[*`]/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim()
const norm = (s: string) =>
  tidy(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
const identifiers = (v: string) =>
  v.replace(
    /^(cur|alt|rota)[–—-]?(\d+)([a-z]?)$/i,
    (_, prefix, n, suffix) =>
      prefix.toUpperCase() + '-' + n.padStart(2, '0') + suffix.toUpperCase(),
  )
const aliases: Record<string, string[]> = {
  id: [
    'código',
    'id da alternativa',
    'alternativa',
    'id alternativa',
    'alt',
    'alt id',
    'id do campus',
    'oferta',
  ],
  curso_id_ref: ['curso id', 'cur', 'id curso', 'id do curso', 'curso ref'],
  nome: [
    'nome do curso',
    'curso',
    'graduação',
    'cursos',
    'curso selecionado',
    'cursos selecionados',
  ],
  grau_esperado: ['grau', 'tipo', 'titulação', 'tipo de graduação'],
  status: ['prioridade', 'interesse', 'classificação'],
  criterios_curriculares_chave: [
    'critério',
    'critérios',
    'disciplinas',
    'currículo',
    'grade',
    'foco',
    'foco central',
    'conteúdos',
    'critérios curriculares',
  ],
  carreiras: [
    'carreira',
    'carreiras possíveis',
    'profissões',
    'áreas de atuação',
    'saídas profissionais',
  ],
  riscos_a_checar_no_campus: ['risco', 'riscos', 'riscos a checar', 'pontos de atenção'],
  experimento: ['teste', 'experimento vocacional'],
  universidade: [
    'instituição',
    'ies',
    'sigla',
    'universidades',
    'nome da universidade',
    'faculdade',
    'instituição de ensino',
  ],
  campus: ['campi', 'câmpus', 'unidade'],
  cidade_uf: ['cidade', 'localização', 'cidade estado', 'município'],
  modalidade: ['formato'],
  duracao_padrao_semestres: ['semestres', 'duração', 'duração em semestres', 'duração semestres'],
  faixa_academica: ['acadêmica', 'formação', 'qualidade acadêmica'],
  faixa_profissional: ['profissional', 'oportunidades profissionais'],
  cobertura_evidencias: ['cobertura', 'evidências'],
  diferenciais_exclusivos: ['diferenciais', 'diferencial', 'benefícios'],
  fontes: ['fonte', 'referência'],
  custo_mensal_realista_garantido_brl: [
    'custo mensal',
    'mensal',
    'custo mensal r',
    'custo mensal brl',
    'custo mensal realista',
    'mensalidade',
    'custo de vida',
  ],
  custo_inicial_mudanca_brl: ['custo inicial', 'mudança', 'gastos iniciais'],
  custo_total_graduacao_realista_brl: ['custo total', 'total', 'total da graduação'],
  horas_livres_semanais_estimadas: [
    'horas livres',
    'tempo livre',
    'horas livres semanais',
    'horas livres semana',
    'horas livres h',
  ],
  status_restricao_financeira: ['situação financeira', 'orçamento', 'viabilidade'],
  rota_id: ['rota', 'id da rota', 'código da rota', 'id rota'],
  processo: ['processo seletivo', 'forma de ingresso', 'via de ingresso', 'seleção', 'vestibular'],
  status_edital: ['edital', 'status do edital'],
  data_prova_ou_inscricao: ['data', 'prazo', 'data da prova', 'inscrição', 'data de inscrição'],
  custo_inscricao_brl: ['taxa', 'taxa de inscrição', 'custo inscrição', 'custo', 'valor'],
  nota_candidato_central: ['minha nota', 'nota do candidato', 'nota'],
  corte_primeira_chamada_ref: ['corte', 'nota de corte', 'primeira chamada'],
  ultimo_convocado_ref: ['último convocado'],
  nota_minima_atendida: ['mínimos', 'nota mínima'],
  acao: ['próxima ação', 'ações'],
  evento: ['compromisso'],
  enquadramento: ['decisão', 'tipo de decisão', 'objetivo da decisão'],
  status_decisao: ['situação', 'status da decisão'],
  escolha_do_estudante: ['minha escolha', 'escolha confirmada'],
  gatilhos_para_reexecutar_m06: ['próximos passos', 'próximas ações', 'pendências'],
  recomendacao: ['recomendação da ia', 'recomendação final', 'síntese', 'resumo executivo'],
}
const columns = new Map<string, string>()
for (const [key, words] of Object.entries(aliases))
  for (const word of [key, ...words]) columns.set(norm(word), key)
function key(s: string) {
  const n = norm(s)
  return columns.get(n) ?? n
}
function remap(v: Row) {
  const out: Row = {}
  for (const [name, value] of Object.entries(v)) {
    if (['constructor', 'prototype', '__proto__'].includes(name)) continue
    const k = key(name)
    if (k) out[k] = value
  }
  return out
}
function cells(s: string) {
  return s
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((c) => tidy(c.replace(/\\\|/g, '|')))
}
function markdown(text: string) {
  const lines = text.split('\n')
  const rows: Row[] = []
  let listSection = ''
  let current: Row = {}
  const flush = () => {
    if (Object.keys(current).length) rows.push(current)
    current = {}
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    // Copying a rendered table from a chat often yields tab-separated text.
    if (line.includes('\t') && lines[i + 1]?.includes('\t')) {
      const header = line.split('\t').map(key)
      if (
        header.some((k) =>
          ['nome', 'universidade', 'processo', 'custo_mensal_realista_garantido_brl'].includes(k),
        )
      ) {
        flush()
        while (lines[i + 1]?.includes('\t')) {
          const cells = lines[++i].split('\t').map(tidy)
          if (cells.length !== header.length)
            throw Error('Uma linha perdeu a formatação. Copie o bloco YAML do fim da resposta.')
          rows.push(Object.fromEntries(header.map((k, n) => [k, cells[n]])))
        }
        continue
      }
    }
    if (line.includes('|') && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] ?? '')) {
      flush()
      const header = cells(line).map(key)
      i++
      while (lines[i + 1]?.includes('|')) {
        const values = cells(lines[++i])
        if (values.length !== header.length)
          throw Error(
            'Uma linha da tabela tem colunas a mais ou a menos. Peça à IA para enviar o bloco YAML final.',
          )
        rows.push(Object.fromEntries(header.map((k, n) => [k, values[n]])))
      }
      continue
    }
    const plain = tidy(line).replace(/^(?:#{1,6}|[-+•]|\d+[.)])\s*/, '')
    if (/^#{1,6}\s/.test(line)) listSection = norm(plain)
    const heading = plain.match(/^(CUR-\d+|ALT-\d+|ROTA-\d+\w*)\s*[:–—-]\s*(.+)$/i)
    if (heading) {
      flush()
      current = {
        id: heading[1],
        [/^cur/i.test(heading[1])
          ? 'nome'
          : /^alt/i.test(heading[1])
            ? 'universidade'
            : 'processo']: heading[2],
      }
      continue
    }
    const bullet = line.match(/^(?:[-+*•]|\d+[.)])\s+\*\*([^:*]+)\*\*(?:\s*\(([^)]+)\))?\s*$/)
    if (
      bullet &&
      /^(?:cursos|cursos_selecionados|cursos_sugeridos|cursos_recomendados|universidades|universidades_sugeridas)$/.test(
        listSection,
      )
    ) {
      flush()
      current = listSection.startsWith('cursos')
        ? { nome: bullet[1], grau_esperado: bullet[2] }
        : { universidade: bullet[1], campus: bullet[2] }
      continue
    }
    const pair = plain.match(/^([^:]{1,65}):\s*(.+)$/)
    if (pair) {
      const k = key(pair[1])
      if (['id', 'nome', 'universidade', 'processo', 'rota_id'].includes(k) && k in current) flush()
      if (k) current[k] = pair[2].trim()
    } else if (/^#{1,4} /.test(line)) flush()
  }
  flush()
  return rows
}
function guess(x: Row) {
  if (x.processo || x.rotas_ingresso || x.rota_id) return 4
  if (
    x.custo_mensal_realista_garantido_brl ||
    x.horas_livres_semanais_estimadas ||
    x.custo_total_graduacao_realista_brl
  )
    return 3
  if (x.universidade) return 2
  if (x.nome) return 1
  if (x.enquadramento || x.status_decisao || x.recomendacao) return 5
  return -1
}
function mdPayload(text: string, step?: number) {
  const rows = markdown(text)
  const target = step ?? rows.map(guess).find((i) => i >= 0)
  if (target === undefined) return {}
  const values = rows.filter((r) => guess(r) === target)
  if (target === 1 && values.length) return { [roots[1]]: { cursos_selecionados: values } }
  if ((target === 2 || target === 3) && values.length)
    return { [roots[target]]: { alternativas: values } }
  if (target === 4 && values.length) {
    const groups = new Map<string, Row[]>()
    for (const r of values) {
      const ref = str(r.id) || str(r.universidade)
      const list = groups.get(ref) ?? []
      list.push(r)
      groups.set(ref, list)
    }
    return {
      [roots[4]]: {
        alternativas: Array.from(groups, ([id, rotas_ingresso]) => ({ id, rotas_ingresso })),
      },
    }
  }
  if (target === 5 && values.length) return { [roots[5]]: Object.assign({}, ...values) }
  return {}
}

function readYaml(raw: string) {
  try {
    return parse(raw, { maxAliasCount: 0, prettyErrors: false }) as unknown
  } catch {
    throw Error(
      'O bloco YAML está incompleto ou com recuos inválidos. Copie o bloco inteiro, incluindo o título da etapa.',
    )
  }
}

function unpack(raw: string, step?: number): Row {
  // Prefer a named final block over the human-readable tables at the top of a report.
  const blocks = [
    ...raw.matchAll(
      /^[ \t]*(?:```|~~~)(?:ya?ml|md|markdown)?[ \t]*\n([\s\S]*?)^[ \t]*(?:```|~~~)[ \t]*$/gim,
    ),
  ].map((m) => m[1])
  const rootLine = /^ *(FICHA_PERFIL_SODU_V1|HANDOFF_MODULO_0[2-5]|REGISTRO_DECISAO_SODU_V1) *:/m
  const named = blocks.filter((b) => rootLine.test(b))
  if (named.length) {
    const payload: Row = {}
    for (const b of named) Object.assign(payload, row(readYaml(b.slice(b.search(rootLine)).trim())))
    return payload
  }
  const index = raw.search(rootLine)
  if (index >= 0)
    return row(
      readYaml(
        raw
          .slice(index)
          .split(/^\s*(?:```|~~~)/m)[0]
          .trim(),
      ),
    )
  const title = /^(?:#{1,5}\s*)?(?:\*\*)?FICHA_PERFIL_SODU_V1(?:\*\*)?\s*$/im
  const pos = raw.search(title)
  if (pos >= 0)
    return {
      [roots[0]]: raw
        .slice(pos)
        .split(/^\s*(?:```|~~~)/m)[0]
        .trim(),
    }
  if (
    /^#{1,4}\s+(?:ficha (?:de )?)?perfil (?:pessoal|do estudante)/im.test(raw) &&
    raw.length >= 65
  ) {
    return { [roots[0]]: '# ' + roots[0] + '\n' + raw }
  }
  for (const b of [...blocks, raw]) {
    if (
      /^\s*(?:cursos_selecionados|cursos|universidades|alternativas|enquadramento|rotas_ingresso)\s*:/im.test(
        b,
      ) ||
      /^\s*-\s*(id|nome|universidade|curso):/i.test(b)
    ) {
      const data = readYaml(b.trim())
      const obj = row(data)
      if (obj.cursos || obj.cursos_selecionados)
        return {
          [roots[1]]: { ...obj, cursos_selecionados: obj.cursos ?? obj.cursos_selecionados },
        }
      if (obj.enquadramento) return { [roots[5]]: obj }
      const items = Array.isArray(data) ? data : (obj.universidades ?? obj.alternativas)
      if (Array.isArray(items)) {
        const t = guess(remap(row(items[0])))
        if (t === 1) return { [roots[1]]: { cursos_selecionados: items } }
        if (t >= 2 && t < 5) return { [roots[t]]: { ...obj, alternativas: items } }
      }
    }
  }
  return mdPayload(raw, step)
}
const optional = (value: unknown) =>
  /^(?:—|-|null|a definir|a confirmar|não informado|n\/a|\[.*\])$/i.test(str(value))
    ? ''
    : str(value)
function duration(v: unknown) {
  const text = str(v)
  const match = text.match(/^(\d+(?:[.,]\d+)?)\s*(anos?|semestres?)?$/i)
  if (!match) return ''
  const n = Number(match[1].replace(',', '.')) * (/^ano/i.test(match[2] || '') ? 2 : 1)
  return Number.isInteger(n) && n > 0 ? String(n) : ''
}

function campusRef(x: Row, j: Journey) {
  const ref = identifiers(str(x.id))
  if (j.campuses.some((a) => a.id === ref)) return ref
  if (/^ALT-/i.test(ref)) return ref
  const name = norm(str(x.universidade) || ref)
  const match = j.campuses.filter(
    (a) => norm(a.name) === name && (!x.campus || norm(a.campus) === norm(str(x.campus))),
  )
  if (match.length === 1) return match[0].id
  if (!ref && !name && j.campuses.length === 1) return j.campuses[0].id
  throw Error('Use o código ALT de cada opção para ligar a resposta à universidade correta.')
}

function normalizeSection(i: number, value: unknown, j: Journey) {
  if (i === 0) return value
  const data = Array.isArray(value)
    ? { [i === 1 ? 'cursos_selecionados' : 'alternativas']: value }
    : row(value)
  if (i === 5) {
    const d = remap(data)
    const frame = norm(str(d.enquadramento))
      .toUpperCase()
      .replace(/^ENQUADRAMENTO_/, '')
    return { ...data, ...d, enquadramento: frame, status_decisao: d.status_decisao ?? d.status }
  }
  const field = i === 1 ? 'cursos_selecionados' : 'alternativas'
  const list = data[field] ?? data[i === 1 ? 'cursos' : 'universidades']
  if (!Array.isArray(list)) return data
  const used = new Set<string>()
  const ids = [...j.courses, ...j.campuses, ...j.campuses.flatMap((a) => a.routes)].map((x) => ({
    id: x.id,
  }))
  const allocate = (prefix: string, supplied: string) => {
    const id = identifiers(supplied) || nextId(ids, prefix)
    if (used.has(id))
      throw Error(
        'O código ' +
          id +
          ' aparece mais de uma vez. Peça à IA um código diferente para cada item.',
      )
    used.add(id)
    ids.push({ id })
    return id
  }
  const rows = list.map((item) => {
    const x = remap(typeof item === 'string' ? { nome: item } : row(item))
    if (i === 1) {
      const name = optional(x.nome)
      const prior = j.courses.find((c) => norm(c.name) === norm(name))
      if (!name) return { ...x, nome: '' }
      return {
        ...x,
        nome: name,
        id: allocate('CUR', str(x.id) || str(x.curso_id_ref) || prior?.id || ''),
      }
    }
    if (i === 2) {
      if (!optional(x.universidade)) return { ...x, universidade: '' }
      let course = str(x.nome),
        ref = identifiers(str(x.curso_id_ref))
      if (/^CUR-\d+$/i.test(course)) {
        ref = identifiers(course)
        course = ''
      }
      const identified = j.courses.find((c) => c.id === ref)
      if (
        identified &&
        course &&
        norm(identified.name) !== norm(course) &&
        j.courses.some((c) => c.id !== ref && norm(c.name) === norm(course))
      )
        throw Error(
          'O código ' +
            ref +
            ' está ligado a outro curso. Peça à IA para manter os códigos originais.',
        )
      if (!course && !ref && j.courses.length === 1) ref = j.courses[0].id
      if (!course && !ref)
        throw Error(
          'Falta o curso de ' +
            str(x.universidade) +
            '. Peça à IA o nome ou o código do curso em cada linha.',
        )
      const prior = j.campuses.find(
        (a) =>
          norm(a.name) === norm(str(x.universidade)) &&
          norm(a.campus) === norm(str(x.campus)) &&
          norm(a.shift) === norm(str(x.turno)) &&
          (a.courseId === ref ||
            j.courses.some((c) => c.id === a.courseId && norm(c.name) === norm(course))),
      )
      return {
        ...x,
        id: allocate('ALT', str(x.id) || prior?.id || ''),
        curso: course,
        curso_id_ref: ref,
        grau: x.grau_esperado,
        duracao_padrao_semestres: duration(x.duracao_padrao_semestres),
        riscos_academicos_identificados:
          x.riscos_academicos_identificados ?? x.riscos_a_checar_no_campus,
      }
    }
    if (i === 3 && str(x.custo_mensal_realista_garantido_brl).includes('R$ X')) return x
    if (
      i === 4 &&
      Array.isArray(x.rotas_ingresso) &&
      str(row(x.rotas_ingresso[0]).processo).startsWith('[')
    )
      return x
    const id = campusRef(x, j)
    if (used.has(id))
      throw Error('Há duas entradas para ' + id + '. Agrupe os dados da mesma opção.')
    used.add(id)
    if (i === 3)
      return {
        ...x,
        id,
        status_restricao_financeira: x.status_restricao_financeira ?? x.status,
        principais_riscos_pessoais_financeiros:
          x.principais_riscos_pessoais_financeiros ?? x.riscos_a_checar_no_campus,
      }
    const routes = Array.isArray(x.rotas_ingresso) ? x.rotas_ingresso : x.processo ? [x] : []
    return {
      ...x,
      id,
      rotas_ingresso: routes.map((v) => {
        const route = remap(row(v))
        const date = str(route.data_prova_ou_inscricao).replace(
          /^(\d\d)\/(\d\d)\/(\d{4})$/,
          '$3-$2-$1',
        )
        return {
          ...route,
          rota_id: allocate('ROTA', str(route.rota_id)),
          data_prova_ou_inscricao: date,
          fonte: route.fontes,
          status_edital: route.status_edital ?? route.status,
        }
      }),
    }
  })
  return { ...data, [field]: rows }
}

export function decodeAnswer(text: string, step?: number) {
  if (/## (?:1\. Papel|Inicialização)|SODU_PROMPT_V2/m.test(text))
    throw Error(
      'Você colou o prompt. Envie-o na conversa com a IA e traga apenas a resposta final.',
    )
  const data = unpack(text, step)
  const found = roots.map((k, i) => (data[k] !== undefined ? i : -1)).filter((i) => i >= 0)
  if (step !== undefined && found.length && !found.includes(step))
    throw Error(
      'Esta resposta é de “' +
        titles[found[0]] +
        '”. Cole aqui o resultado de “' +
        titles[step] +
        '”.',
    )
  if (!found.length)
    throw Error(
      'Ainda não encontrei um resultado estruturado. Confira se a IA terminou e incluiu a ficha, a tabela ou o bloco YAML final.',
    )
  return {
    data,
    normalize: (i: number, journey: Journey) => normalizeSection(i, data[roots[i]], journey),
  }
}
