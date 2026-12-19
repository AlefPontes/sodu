import { useState } from 'react'
import { Check, Download, FileText, Printer } from 'lucide-react'
import {
  frames,
  modes,
  criteria,
  describe,
  courseName,
  started,
  pad,
  day,
} from '../domain/model'
import type { Journey, EditorProps, Campus } from '../domain/model'
import { estimate, evaluate, percentages, routeLabel, ties, sensitivity } from '../domain/logic'
import { download, report } from '../domain/export'
import { Field, Need, go, useCampus } from './UI'
import { Calendar } from './Planning'
import { JOURNEY_STEPS } from './UI/Steps/journeySteps'
import StepIcon from './UI/Steps/StepIcon'

function Results({ j }: { j: Journey }) {
  const rows = evaluate(j)
  const pairs = ties(j)
  const analysis = sensitivity(j)
  const names = (items: Campus[]) => items.map((a) => describe(j, a)).join(' / ')
  return (
    <div>
      <h2>Resultado por opção</h2>
      <p className="muted mt-2">
        A escala vai até 100. Quando faltam notas, o intervalo mostra os extremos possíveis. A
        dificuldade de ingresso fica fora da pontuação.
      </p>
      {rows.map(({ a, score, blocked }) => (
        <div className="record" key={a.id}>
          <div className="grow">
            <strong>{describe(j, a)}</strong>
            {blocked && <p className="error">{blocked}</p>}
            {j.frame !== 'PREFERENCIA' && (
              <p className="muted">
                {a.routes.map(routeLabel).join(' / ') || 'Sem processo identificado'}
              </p>
            )}
          </div>
          <b className="score">{score}</b>
        </div>
      ))}
      {pairs.length > 0 && (
        <div className="callout mt-4">
          <strong>Empate técnico</strong>
          <p>Os intervalos se sobrepõem ou a distância entre as pontuações é de até 5 pontos.</p>
          {pairs.map(([a, b]) => (
            <p key={a.id + b.id}>
              {describe(j, a)} e {describe(j, b)}
            </p>
          ))}
        </div>
      )}
      <details className="fold mt-5">
        <summary>O resultado muda se eu ajustar os pesos?</summary>
        {analysis ? (
          <div className="space-y-3">
            <p>
              Com os pesos atuais, ficam a até 5 pontos da maior nota <b>{names(analysis.base)}</b>.
            </p>
            <p>
              Testamos {analysis.count} cenários. Em cada um, o peso de um critério subiu ou caiu 10
              pontos percentuais e os demais foram redistribuídos para fechar 100%.
            </p>
            {analysis.changes.length ? (
              <>
                <b>Alterações entre as primeiras opções</b>
                {analysis.changes.map(({ i, target, top }) => (
                  <p key={i + '-' + target}>
                    {criteria[i]} com {target}% · {names(top)}
                  </p>
                ))}
              </>
            ) : (
              <p>O grupo das primeiras opções se manteve em todos os cenários testados.</p>
            )}
            <p>
              <b>Fronteira de Pareto</b> · {names(analysis.pareto)}
            </p>
            <p>
              Para cada opção desse grupo, nenhuma outra iguala ou supera suas notas em todos os
              critérios ativos e melhora ao menos uma.
            </p>
          </div>
        ) : (
          <p>
            Para simular a variação dos pesos, complete as seis avaliações de pelo menos duas opções
            viáveis do mesmo curso. Quando há cursos diferentes na seleção, compare os resultados
            por objetivo.
          </p>
        )}
      </details>
    </div>
  )
}
export function Decision(props: EditorProps) {
  const { j, update } = props
  const { a, change, picker } = useCampus(props)
  if (!a) return <Need />
  const weights = percentages(j.weights)
  const setWeight = (index: number, v: number) =>
    update({ weights: j.weights.map((w, k) => (index === k ? v : w)) })
  const eligible = evaluate(j).filter((r) => !r.blocked)
  const valid = eligible.some((r) => r.a.id === j.choice)
  const blocked = estimate(j, a).blocked
  return (
    <div className="sheet stack">
      <Field
        wide
        label="Recomendação da IA"
        kind="area"
        value={j.recommendation}
        set={(recommendation) => update({ recommendation })}
      />
      <label className="field">
        <span>Qual decisão você quer tomar?</span>
        <select
          value={j.frame}
          onChange={(e) => update({ frame: e.target.value as Journey['frame'] })}
        >
          {modes.map((mode, k) => (
            <option value={mode} key={mode}>
              {frames[k]}
            </option>
          ))}
        </select>
      </label>
      {j.profile.limits && (
        <div className="callout">
          <b>Seus limites</b>
          <p>{j.profile.limits}</p>
        </div>
      )}
      <details className="fold">
        <summary>Ajustar pesos dos critérios · {weights.reduce((a, b) => a + b, 0)}%</summary>
        <p className="muted my-4">
          Os pesos iniciais são uma sugestão. Dê mais importância ao que diferencia suas opções. Os
          outros percentuais se ajustam para manter a soma em 100%.
        </p>
        {criteria.map((label, k) => (
          <label className="slider" key={label}>
            {label}
            <input
              aria-label={label}
              type="range"
              min="0"
              max="100"
              value={j.weights[k]}
              onChange={(e) => {
                const v = Number(e.target.value)
                if (v || j.weights.some((w, i) => i !== k && w > 0)) setWeight(k, v)
              }}
            />
            <b>{weights[k]}%</b>
          </label>
        ))}
        <button
          className="text-btn mt-2"
          onClick={() => update({ weights: [25, 20, 20, 15, 15, 5] })}
        >
          Restaurar pesos iniciais
        </button>
      </details>
      {picker}
      <details className="fold" open={!!a.blocked || undefined}>
        <summary>Há alguma restrição que elimina esta opção?</summary>
        <div className="fields mt-4">
          <Field
            label="Restrição obrigatória violada"
            value={a.blocked}
            set={(blocked) => change({ blocked })}
            placeholder="Em branco para manter na seleção"
          />
          <Field
            label="Quando ela voltaria à seleção?"
            value={a.returnIf}
            set={(returnIf) => change({ returnIf })}
          />
        </div>
      </details>
      {blocked ? (
        <div className="callout">Fora da seleção · {blocked}</div>
      ) : (
        <div>
          <h2>Avaliação da opção</h2>
          <p className="muted mt-2 mb-4">
            Use o que descobriu sobre o curso e o campus. Deixe em aberto o que ainda precisa
            investigar.
          </p>
          <div className="fields">
            {criteria.map((c, k) => (
              <label className="field" key={k}>
                <span>
                  {c} · {weights[k]}%
                </span>
                <select
                  value={a.ratings[k] ?? ''}
                  onChange={(e) =>
                    change({
                      ratings: a.ratings.map((r, i) =>
                        i === k ? (e.target.value === '' ? null : Number(e.target.value)) : r,
                      ),
                    })
                  }
                >
                  <option value="">Sem informação</option>
                  {[
                    'Muito desfavorável',
                    'Abaixo do esperado',
                    'Adequada',
                    'Muito favorável',
                    'Excepcional',
                  ].map((desc, i) => (
                    <option key={desc} value={i * 25}>
                      {i * 25} · {desc}
                    </option>
                  ))}
                  {a.ratings[k] !== null && a.ratings[k]! % 25 !== 0 && (
                    <option value={a.ratings[k]!}>{a.ratings[k]}</option>
                  )}
                </select>
              </label>
            ))}
            <Field
              wide
              kind="area"
              label="O que justifica essas notas?"
              value={a.grounds}
              set={(grounds) => change({ grounds })}
              placeholder="Registre evidências, pontos fortes e o que pode mudar sua avaliação."
            />
          </div>
        </div>
      )}
      <Results j={j} />
      {j.frame !== 'PREFERENCIA' && <Calendar j={j} />}
      {j.frame === 'MATRICULA' && (
        <p className="callout">
          Antes de aceitar ou recusar uma vaga, verifique no edital as regras de matrícula,
          desistência e permanência na lista.
        </p>
      )}
      <div className="fields">
        <label className="field wide">
          <span>Minha escolha por enquanto</span>
          <select
            value={valid ? j.choice : ''}
            onChange={(e) => update({ choice: e.target.value })}
          >
            <option value="">Em aberto</option>
            {eligible.map(({ a }) => (
              <option key={a.id} value={a.id}>
                {describe(j, a)}
              </option>
            ))}
          </select>
        </label>
        <Field
          wide
          label="Situação"
          options={['Pronta para ação', 'Condicional a experimento', 'Aguardando notas/editais']}
          value={j.resolution}
          set={(resolution) => update({ resolution })}
        />
        <Field
          wide
          kind="area"
          label="O que falta fazer ou confirmar?"
          value={j.next}
          set={(next) => update({ next })}
          placeholder="Em que condição você mudaria de escolha? Qual é o próximo passo?"
        />
      </div>
    </div>
  )
}
export function Comparison({ j }: { j: Journey }) {
  const [selected, set] = useState<string[]>([])
  const list = selected.length ? j.campuses.filter((a) => selected.includes(a.id)) : j.campuses
  const fields: [string, (a: Campus) => string, number][] = [
    ['Curso', (a) => courseName(j, a), 1],
    ['Campus', (a) => [a.campus, a.city].filter(Boolean).join(' · '), 2],
    ['Turno e modalidade', (a) => [a.shift, a.format].filter(Boolean).join(' · '), 2],
    ['Duração', (a) => (a.semesters ? a.semesters + ' semestres' : ''), 2],
    ['Formação', (a) => a.academic, 2],
    ['Oportunidades', (a) => a.professional, 2],
    ['Diferenciais', (a) => a.opportunities, 2],
    ['Riscos', (a) => a.issues, 2],
    ['Custo mensal', (a) => estimate(j, a).monthLabel, 3],
    ['Custo total', (a) => estimate(j, a).totalLabel, 3],
    ['Orçamento', (a) => estimate(j, a).status, 3],
    ['Horas restantes', (a) => estimate(j, a).freeLabel, 3],
    ['Ingresso', (a) => a.routes.map(routeLabel).join('\n'), 4],
    ['Avaliação', (a) => evaluate(j).find((r) => r.a === a)!.score, 5],
  ]
  return (
    <>
      <div className="intro">
        <h1>Comparativo</h1>
        <p>Veja as diferenças entre os cursos e campi identificados nas respostas da IA.</p>
      </div>
      {!j.campuses.length ? (
        <Need />
      ) : (
        <>
          <div className="flex flex-wrap gap-2 mb-5">
            <button className="chip" aria-pressed={!selected.length} onClick={() => set([])}>
              Todas as opções
            </button>
            {j.campuses.map((a) => (
              <button
                className="chip"
                key={a.id}
                aria-pressed={selected.includes(a.id)}
                onClick={() =>
                  set(
                    selected.includes(a.id)
                      ? selected.filter((id) => id !== a.id)
                      : [...selected, a.id],
                  )
                }
              >
                {selected.includes(a.id) && <Check size={15} />}
                {describe(j, a)}
              </button>
            ))}
          </div>
          <div className="sheet table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Critério</th>
                  {list.map((a) => (
                    <th key={a.id}>{a.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fields.map(([name, fn, i]) => (
                  <tr key={name}>
                    <th>
                      <a href={JOURNEY_STEPS[i].href}>{name}</a>
                    </th>
                    {list.map((a) => (
                      <td key={a.id}>{fn(a) || '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted mt-4">
            Os traços indicam informações pendentes. Os totais consideram apenas os gastos
            preenchidos. Selecione um critério para editar a etapa correspondente.
          </p>
          <div className="end">
            <button className="btn secondary" onClick={() => go(2)}>
              Editar opções
            </button>
            <button className="btn primary" onClick={() => go(5)}>
              Avaliar opções
            </button>
          </div>
        </>
      )}
    </>
  )
}
export function Reports({ j }: { j: Journey }) {
  const available = JOURNEY_STEPS.map((_, i) => i).filter((i) => started(j, i))
  const [id, set] = useState<number>(-1)
  const last = JOURNEY_STEPS.length - 1
  const active = available.includes(id) ? id : j.done.includes(last) ? last : available[0]
  const save = () =>
    download('SODU-' + day() + '.md', available.map((i) => report(j, i)).join('\n\n---\n\n'))
  return (
    <>
      <div className="intro split">
        <div>
          <h1>Relatórios</h1>
          <p>Consulte suas anotações e os resultados de cada etapa.</p>
        </div>
        {available.length > 0 && (
          <button className="btn secondary" onClick={save}>
            <Download size={17} />
            Baixar todos
          </button>
        )}
      </div>
      {!available.length ? (
        <div className="sheet empty">
          <FileText size={36} />
          <h2>Seus relatórios começam no perfil</h2>
          <p>Assim que você confirmar a primeira resposta da IA, o resumo aparecerá aqui.</p>
          <button className="btn primary" onClick={() => go(0)}>
            Começar com IA
          </button>
        </div>
      ) : (
        <div className="reports">
          <aside>
            {available.map((i) => (
              <button key={i} onClick={() => set(i)} aria-pressed={active === i}>
                <StepIcon journeyStep={JOURNEY_STEPS[i]} />
                {JOURNEY_STEPS[i].title}
              </button>
            ))}
          </aside>
          <div className="sheet min-w-0">
            <div className="split mb-5 actions">
              <button className="text-btn" onClick={() => go(active)}>
                Editar etapa
              </button>
              <div className="flex gap-2">
                <button
                  className="icon"
                  aria-label="Imprimir relatório"
                  title="Imprimir ou salvar PDF"
                  onClick={() => window.print()}
                >
                  <Printer size={19} />
                </button>
                <button
                  className="icon"
                  aria-label="Baixar relatório"
                  title="Baixar Markdown"
                  onClick={() => download(pad(active + 1) + '-SODU.md', report(j, active))}
                >
                  <Download size={19} />
                </button>
              </div>
            </div>
            <article>
              {report(j, active, false)
                .split('\n')
                .map((line, i) => {
                  const str = line
                    .replaceAll('**', '')
                    .replaceAll('[DECLARADO] ', '')
                    .replaceAll('[INDEFINIDO]', 'A definir')
                    .replace(/^- /, '• ')
                  if (/^#+ /.test(str))
                    return (
                      <h2 key={i}>
                        {str.replace(/^#+ /, '').replace('FICHA_PERFIL_SODU_V1', 'Ficha de perfil')}
                      </h2>
                    )
                  return str ? <p key={i}>{str}</p> : null
                })}
            </article>
            {active !== 0 && j.originals[active] && (
              <details className="fold mt-5">
                <summary>Ver resposta original da IA</summary>
                <pre>{j.originals[active]}</pre>
              </details>
            )}
          </div>
        </div>
      )}
    </>
  )
}
