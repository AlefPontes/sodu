import { stringify } from 'yaml'
import {
  brl,
  courseName,
  criteria,
  day,
  describe,
  frames,
  modes,
  started,
  titles,
  readNum,
  round,
} from './model.ts'
import type { Journey } from './model.ts'
import { baseline, estimate, evaluate, percentages, routeLabel, ties, timeline } from './logic.ts'

import { roots, withOriginal } from './protocol.ts'
const list = (s: string) => (s.trim() ? s.split('\n').filter(Boolean) : [])
export function profileText(j: Journey) {
  const p = j.profile
  const tag = (s: string) => (s.trim() ? '[DECLARADO] ' + s : '[INDEFINIDO]')
  const info = (label: string, s: string) => '- ' + label + ' — ' + tag(s)
  const fields = [
    [
      'Contexto pessoal, financeiro e geográfico',
      info('Cidade', p.city),
      info('Mudança', p.move),
      info('Apoio e trabalho', p.support),
      info(
        p.strict ? 'Teto obrigatório' : 'Orçamento mensal',
        p.ceiling ? brl(readNum(p.ceiling)) : '',
      ),
    ],
    ['Histórico e perfil acadêmico', info('Experiências e disciplinas', p.academic)],
    ['Interesses e motivações', info('Interesses', p.interests), info('Expectativas', p.career)],
    ['Interesses ainda não explorados', info('Hipóteses', '')],
    [
      'Preferências e restrições',
      info('Prioridades', p.priorities.join(', ')),
      info('Restrições', p.limits),
    ],
    ['Rotina e estilo de vida', info('Semana desejada', p.routine)],
    ['Dúvidas decisivas', info('A investigar', p.doubts)],
  ]
  const extra = fields
    .map((f, i) => [
      '## ' + (i + 1) + '. ' + f[0],
      ...f.slice(1).filter((s) => !p.original || !s.endsWith('[INDEFINIDO]')),
    ])
    .filter((f) => f.length > 1)
    .map((f) => f.join('\n'))
    .join('\n\n')
  if (p.original)
    return (
      p.original.trim() +
      ((extra || p.year) && p.date
        ? '\n\n## Atualização pelo estudante\n' +
          (p.year ? info('Ingresso', p.year) + '\n' : '') +
          extra
        : '')
    )
  return [
    '# ' + roots[0],
    '- Data da coleta — ' + (p.date || day()),
    info('Horizonte de ingresso', p.year),
    '- Completude do perfil — ' + (j.done.includes(0) ? 'Revisado pelo estudante' : 'Parcial'),
    '\n' + extra,
  ].join('\n')
}
export function block(j: Journey, i: number): unknown {
  const base = baseline(j)
  const weights = percentages(j.weights)
  switch (i) {
    case 0:
      return profileText(j)
    case 1:
      return {
        cursos_selecionados: j.courses.map((c) => ({
          id: c.id,
          nome: c.name,
          grau_esperado: c.degree,
          status: c.status,
          criterios_curriculares_chave: list(c.subjects),
          riscos_a_checar_no_campus: list(c.risks),
          carreiras: c.careers,
          experimento: c.test,
        })),
        duvidas_ainda_abertas: list(j.doubts),
      }
    case 2:
      return {
        data_referencia: day(),
        busca_web_usada: false,
        alternativas: j.campuses.map((a) => ({
          id: a.id,
          curso_id_ref: a.courseId,
          universidade: a.name,
          campus: a.campus,
          cidade_uf: a.city,
          curso: courseName(j, a),
          grau: j.courses.find((c) => c.id === a.courseId)?.degree,
          turno: a.shift,
          modalidade: a.format,
          duracao_padrao_semestres: readNum(a.semesters) || null,
          faixa_academica: a.academic,
          faixa_profissional: a.professional,
          cobertura_evidencias: a.evidence,
          diferenciais_exclusivos: list(a.opportunities),
          riscos_academicos_identificados: list(a.issues),
          fontes: a.source,
        })),
      }
    case 3:
      return {
        data_referencia: day(),
        cidade_origem: j.profile.city,
        alt_base_financeira: base?.a.id,
        horizonte_break_even_meses: 60,
        alternativas: j.campuses.map((a) => {
          const e = estimate(j, a)
          const delta =
            e.total !== null && !e.partial && a.cost.initial && base
              ? round(e.total - base.total!)
              : null
          return {
            id: a.id,
            custo_inicial_mudanca_brl: a.cost.initial || null,
            custo_mensal_realista_garantido_brl: e.monthLabel,
            custo_total_graduacao_realista_brl: e.totalLabel,
            status_restricao_financeira: e.status,
            delta_custo_total_vs_base_brl: delta,
            ganho_mensal_break_even_60m_brl: delta === null ? null : round(delta / 60),
            horas_livres_semanais_estimadas: e.free ?? (a.cost.importedTime || null),
            origem_horarios: a.cost.origin,
            principais_riscos_pessoais_financeiros: list(a.cost.notes),
            orcamento_parcial: e.partial,
            rotina_parcial: e.partialHours,
            detalhes: a.cost,
          }
        }),
        alertas_restricao_absoluta: evaluate(j)
          .filter((r) => r.blocked)
          .map((r) => r.a.id + ' ' + r.blocked),
      }
    case 4:
      return {
        data_referencia: day(),
        ingresso_alvo: j.profile.year,
        modalidade_principal: j.category,
        base_notas: j.basis,
        alternativas: j.campuses.map((a) => ({
          id: a.id,
          rotas_ingresso: a.routes.map((r) => ({
            rota_id: r.id,
            processo: r.name,
            status_edital: r.status,
            nota_minima_atendida: r.min,
            elegibilidade: r.eligibility,
            nota_candidato_central: r.score || null,
            corte_primeira_chamada_ref: r.cutoff || null,
            ultimo_convocado_ref: r.last || null,
            competitividade: r.competition || 'Indeterminada',
            data_prova_ou_inscricao: r.date,
            custo_inscricao_brl: r.fee || null,
            evento: r.event,
            fonte: r.details,
            acao: r.action,
          })),
        })),
        dependencias_criticas_pos_resultado: list(j.plan),
      }
    case 5:
      return {
        data_decisao: day(),
        enquadramento: j.frame,
        status_decisao: j.resolution,
        recomendacao: j.recommendation,
        criterios_e_pesos_base: criteria.map((criterio, k) => ({ criterio, peso_pct: weights[k] })),
        avaliacoes: evaluate(j).map((r) => ({
          id: r.a.id,
          notas: r.a.ratings,
          justificativas: r.a.grounds,
          resultado: r.score,
        })),
        eliminadas_restricao_absoluta: evaluate(j)
          .filter((r) => r.blocked)
          .map((r) => ({
            id: r.a.id,
            restricao_violada: r.blocked,
            condicao_retorno: r.a.returnIf,
          })),
        ranking_ou_empates: {
          empates_tecnicos: ties(j).map((pair) => pair.map((a) => a.id).join(' e ')),
        },
        escolha_do_estudante: evaluate(j).some((r) => r.a.id === j.choice && !r.blocked)
          ? j.choice
          : '',
        gatilhos_para_reexecutar_m06: list(j.next),
      }
  }
}
export function panel(j: Journey, indices = titles.map((_, i) => i)) {
  return stringify(
    Object.fromEntries(
      indices
        .filter((i) => started(j, i))
        .map((i) => [roots[i], withOriginal(j.originals[i], i, block(j, i))]),
    ),
    { lineWidth: 0 },
  )
}
const join = (items: (string | false | undefined)[]) => items.filter(Boolean).join('\n')
export function report(j: Journey, i: number, includeSource = true) {
  const base = baseline(j)
  const rows = evaluate(j)
  const content = [
    () => profileText(j),
    () =>
      join([
        ...j.courses.map((c) =>
          join([
            '## ' + c.name,
            [c.degree, c.status].filter(Boolean).join(' · '),
            c.subjects && 'Currículo — ' + c.subjects,
            c.careers && 'Carreiras — ' + c.careers,
            c.risks && 'Riscos — ' + c.risks,
            c.test && 'Experimento — ' + c.test,
            '\n',
          ]),
        ),
        j.doubts,
      ]),
    () =>
      j.campuses
        .map((a) =>
          join([
            '## ' + describe(j, a),
            a.city,
            a.semesters && a.semesters + ' semestres',
            a.academic && 'Formação — ' + a.academic,
            a.professional && 'Oportunidades — ' + a.professional,
            a.evidence && 'Cobertura — ' + a.evidence,
            a.opportunities,
            a.issues,
            a.source,
          ]),
        )
        .join('\n\n'),
    () =>
      j.campuses
        .map((a) => {
          const e = estimate(j, a)
          return join([
            '## ' + describe(j, a),
            'Mensal garantido · ' +
              e.monthLabel +
              (e.partial && e.monthly !== null ? ' (parcial)' : ''),
            'Total da graduação · ' + e.totalLabel,
            e.status,
            e.conditional !== null && 'Com auxílio condicional · ' + brl(e.conditional),
            e.total !== null &&
              !e.partial &&
              !!a.cost.initial &&
              base &&
              'Para compensar a diferença em 60 meses em relação a ' +
                base.a.name +
                ' · ' +
                brl((e.total - base.total!) / 60) +
                '/mês',
            'Tempo restante em 168 h · ' +
              e.freeLabel +
              (e.partialHours && e.free !== null ? ' (parcial)' : ''),
            a.cost.notes,
          ])
        })
        .join('\n\n'),
    () =>
      join([
        j.profile.year,
        j.category,
        j.basis,
        ...timeline(j).map(({ a, r }) =>
          join([
            '\n## ' + describe(j, a),
            routeLabel(r),
            r.score && 'Minha nota · ' + r.score,
            r.cutoff && '1ª chamada · ' + r.cutoff,
            r.last && 'Última convocação · ' + r.last,
            r.details,
            r.fee && 'Inscrição · ' + brl(readNum(r.fee)),
          ]),
        ),
        '\n' + j.plan,
      ]),
    () =>
      join([
        frames[modes.indexOf(j.frame)],
        j.resolution,
        j.recommendation,
        criteria.map((c, k) => c + ' ' + percentages(j.weights)[k] + '%').join(' · '),
        ...rows.map((r) =>
          join([
            '\n## ' + describe(j, r.a),
            'Resultado · ' + r.score,
            r.blocked,
            r.a.returnIf,
            criteria.map((c, k) => c + ' — ' + (r.a.ratings[k] ?? 'pendente')).join('\n'),
            r.a.grounds,
            ...(j.frame === 'PREFERENCIA' ? [] : r.a.routes.map(routeLabel)),
          ]),
        ),
        ...ties(j).map(
          ([a, b]) => 'Empate técnico entre ' + describe(j, a) + ' e ' + describe(j, b),
        ),
        ...rows
          .filter((r) => r.a.id === j.choice && !r.blocked)
          .map((r) => '\nMinha escolha · ' + describe(j, r.a)),
        j.next,
      ]),
  ][i]()
  return (
    '# ' +
    titles[i] +
    '\n\n' +
    content +
    (includeSource && i !== 0 && j.originals[i]
      ? '\n\n## Material importado (versão original)\n' + j.originals[i]
      : '')
  )
}
export function download(name: string, data: string) {
  const url = URL.createObjectURL(new Blob([data], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
