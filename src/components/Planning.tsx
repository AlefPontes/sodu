import { useState } from 'react'
import { Pencil } from 'lucide-react'
import {
  brl,
  dateLabel,
  describe,
  moneyFields,
  readNum,
  routeSchema,
  timeFields,
} from '../domain/model'
import type { Cost, EditorProps, Journey, Route } from '../domain/model'
import { estimate, baseline, competitiveness, timeline } from '../domain/logic'
import { Budget } from './Explore'
import { Field, Need, Remove, useCampus } from './UI'
import Modal from './Modals/Modal'

export function Costs(props: EditorProps) {
  const { j, update } = props
  const { a, change, picker } = useCampus(props)
  if (!a) return <Need />
  const c = a.cost
  const set = (v: Partial<Cost>) => change({ cost: { ...c, ...v } })
  const e = estimate(j, a)
  const base = baseline(j)

  function fields(f: Record<string, string>) {
    return Object.entries(f).map(([name, label]) => (
      <Field
        key={name}
        label={label}
        kind="number"
        placeholder="—"
        value={c[name as keyof Cost]}
        set={(v) => set({ [name]: v })}
      />
    ))
  }
  return (
    <div className="sheet stack">
      {picker}
      <div className="fields">
        <Field
          label="Custo mensal estimado"
          value={c.importedCost}
          set={(importedCost) => set({ importedCost })}
        />
        <Field
          label="Total da graduação"
          value={c.importedTotal}
          set={(importedTotal) => set({ importedTotal })}
        />
        <Field
          label="Tempo livre semanal"
          value={c.importedTime}
          set={(importedTime) => set({ importedTime })}
        />
        <Field
          label="Situação financeira"
          value={c.importedStatus}
          set={(importedStatus) => set({ importedStatus })}
        />
      </div>
      <details className="fold">
        <summary>Simular com meus valores e horários</summary>
        <p className="muted mb-4">
          Os números da simulação têm prioridade no comparativo. Limpe os campos para voltar às
          estimativas da IA.
        </p>
        <div className="stack">
          <div className="fields">
            <Budget p={j.profile} set={(v) => update({ profile: { ...j.profile, ...v } })} />
          </div>
          <div>
            <h2>Seu mês em reais</h2>
            <p className="muted mt-1">
              Preencha os gastos conhecidos. Use zero para despesas que não se aplicam.
            </p>
          </div>
          <div className="fields">
            {fields(moneyFields)}
            {fields({
              aid: 'Benefícios garantidos por mês',
              conditional: 'Bolsas e auxílios incertos por mês',
              initial: 'Mudança e gastos iniciais',
            })}
            <Field
              label="Semestres do curso"
              value={a.semesters}
              set={(v) => {
                if (/^\d{0,3}$/.test(v)) change({ semesters: v })
              }}
              kind="number"
            />
          </div>
          <div className="callout">
            <div className="metrics">
              <div>
                Mensal sem descontos<b>{brl(e.gross)}</b>
              </div>
              <div>
                Com benefícios garantidos<b>{e.monthLabel}</b>
              </div>
              <div>
                Até a formatura<b>{e.totalLabel}</b>
              </div>
            </div>
            {e.status && <p className={e.blocked ? 'error' : ''}>{e.status}</p>}
            {e.conditional !== null && (
              <p>Com os auxílios incertos, o cenário mensal seria de {brl(e.conditional)}.</p>
            )}
            {e.monthly !== null && (!c.initial || e.partial) && j.campuses.length > 1 && (
              <p>
                Para comparar a diferença em 60 meses, complete as despesas e o custo de mudança das
                opções. Use zero quando não houver gasto.
              </p>
            )}
            {e.monthly !== null && (
              <p>
                {e.partial || !c.initial
                  ? 'Estimativa parcial. As despesas em branco estão fora da conta. '
                  : ''}
                O total inclui os gastos iniciais e seis meses por semestre, sem correção.
              </p>
            )}
            {base && e.total !== null && !e.partial && c.initial && base.a.id !== a.id && (
              <p>
                O custo extra em relação a {describe(j, base.a)} é de {brl(e.total - base.total!)}.
                Para compensar em 60 meses, a diferença de renda teria de ser de{' '}
                {brl((e.total - base.total!) / 60)} por mês.
              </p>
            )}
          </div>
          <div>
            <h2>Sua semana em horas</h2>
            <p className="muted mt-1">
              Some os sete dias, sem contar atividades simultâneas duas vezes.
            </p>
          </div>
          <div className="fields">
            {fields(timeFields)}
            <Field
              label="Referência de horários"
              value={c.origin}
              set={(origin) => set({ origin })}
              options={['HORÁRIO_OFICIAL', 'HORÁRIO_SIMULADO']}
            />
            <Field
              label="Bairros, fontes ou riscos"
              value={c.notes}
              set={(notes) => set({ notes })}
            />
          </div>
          <div className="callout">
            <b>Tempo restante das 168 h · {e.freeLabel}</b>
            {e.free !== null && (
              <p>
                {e.free < 0
                  ? 'A semana ultrapassa 168 horas. Revise os valores.'
                  : e.partialHours
                    ? 'Faltam atividades. Esse tempo ainda pode diminuir.'
                    : 'Esse é o tempo que sobra para projetos, lazer e descanso.'}
              </p>
            )}
          </div>
        </div>
      </details>
    </div>
  )
}

export function Calendar({ j }: { j: Journey }) {
  const entries = timeline(j)
  const fees = entries.filter(({ r }) => r.fee)
  const total = fees.reduce((n, { r }) => n + readNum(r.fee), 0)
  return (
    <div>
      <h2>Calendário de ingresso</h2>
      {!entries.length && (
        <p className="muted mt-3">
          Os processos com data identificada na resposta da IA aparecem aqui em ordem cronológica.
        </p>
      )}
      {entries.map(({ a, r }, i) => {
        const conflict = r.date && entries.some((x, k) => i !== k && x.r.date === r.date)
        return (
          <div key={r.id} className="record flex-wrap">
            <div className="grow">
              <strong>
                {a.name} · {r.name}
              </strong>
              <p>{[r.event, r.action].filter(Boolean).join(' · ')}</p>
              {conflict && (
                <p className="error">
                  Há outro compromisso nessa data. Confira se os horários são compatíveis.
                </p>
              )}
            </div>
            <span>{dateLabel(r.date) || 'Sem data'}</span>
          </div>
        )
      })}
      {!!fees.length && (
        <p className="mt-4">
          Soma das taxas informadas por opção <b>{brl(total)}</b>. Se uma inscrição valer para
          vários cursos, registre o valor uma única vez.
        </p>
      )}
    </div>
  )
}

export function Admissions(props: EditorProps) {
  const { j, update } = props
  const { a, change, picker } = useCampus(props)
  const [draft, setDraft] = useState<Route>()
  if (!a) return <Need />
  const d = draft
  const set = (v: Partial<Route>) => d && setDraft({ ...d, ...v })

  function save() {
    if (!d?.name.trim()) return
    const r = routeSchema.parse(d)
    change({ routes: a.routes.map((x) => (x.id === r.id ? r : x)) })
    setDraft(undefined)
  }
  return (
    <div className="sheet stack">
      <div className="fields">
        <Field
          label="Ano ou semestre de ingresso"
          placeholder="Ex. 2027.1"
          value={j.profile.year}
          set={(year) => update({ profile: { ...j.profile, year } })}
        />
        <Field
          label="Modalidade de concorrência"
          placeholder="Ex. ampla concorrência"
          value={j.category}
          set={(category) => update({ category })}
        />
        <Field
          wide
          label="Origem das notas"
          value={j.basis}
          set={(basis) => update({ basis })}
          options={['Oficiais', 'Simulados', 'Cenários hipotéticos', 'Ainda sem nota']}
        />
      </div>
      {picker}
      <div>
        <div className="split mb-4">
          <h2>Processos seletivos</h2>
        </div>
        {!a.routes.length ? (
          <p className="empty-note">
            A resposta não trouxe processos para esta opção. Confira o relatório da IA.
          </p>
        ) : (
          a.routes.map((r) => (
            <div key={r.id} className="record">
              <button className="text-left grow" onClick={() => setDraft(r)}>
                <strong>{r.name}</strong>
                <p className="muted">
                  {[r.status, competitiveness(r)].filter(Boolean).join(' · ')}
                </p>
              </button>
              <button className="icon" aria-label={'Editar ' + r.name} onClick={() => setDraft(r)}>
                <Pencil size={17} />
              </button>
              <Remove
                title={'Excluir o processo ' + r.name + ' desta opção?'}
                action={() => change({ routes: a.routes.filter((x) => x.id !== r.id) })}
              />
            </div>
          ))
        )}
      </div>
      <Calendar j={j} />
      <Field
        label="Pendências e regras de matrícula"
        kind="area"
        value={j.plan}
        set={(plan) => update({ plan })}
        placeholder="Documentos, condições de lista de espera e prazos a conferir no edital vigente."
      />
      {d && (
        <Modal title="Editar processo" closeModal={() => setDraft(undefined)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <div className="fields">
              <Field
                required
                autoFocus
                label="Processo"
                placeholder="Ex. Sisu, vestibular"
                value={d.name}
                set={(name) => set({ name })}
              />
              <Field
                label="Edital"
                options={['A verificar', 'Vigente', 'Edição anterior']}
                value={d.status}
                set={(status) => set({ status })}
              />
              <Field
                label="Compromisso"
                value={d.event}
                set={(event) => set({ event })}
                options={['Inscrição', 'Prova', 'Resultado', 'Matrícula', 'Lista de espera']}
              />
              <Field kind="date" label="Data" value={d.date} set={(date) => set({ date })} />
              <Field kind="number" label="Taxa (R$)" value={d.fee} set={(fee) => set({ fee })} />
              <Field
                label="Link ou referência do edital"
                value={d.details}
                set={(details) => set({ details })}
              />
              <Field
                wide
                label="Próxima ação ou risco de perder a vaga"
                value={d.action}
                set={(action) => set({ action })}
              />
              <details className="wide">
                <summary>Comparar notas e requisitos</summary>
                <p className="muted my-3">
                  Use notas finais na mesma escala e modalidade. Confira os pesos e mínimos de cada
                  área no edital antes de comparar.
                </p>
                <div className="fields">
                  <Field
                    label="Atende à modalidade?"
                    options={['Sim', 'Não', 'Indeterminado']}
                    value={d.eligibility}
                    set={(eligibility) => set({ eligibility })}
                  />
                  <Field
                    label="Cumpre as notas mínimas?"
                    options={['Sim', 'Risco', 'Indeterminado']}
                    value={d.min}
                    set={(min) => set({ min })}
                  />
                  <Field
                    wide
                    kind="number"
                    label="Sua nota final"
                    value={d.score}
                    set={(score) => set({ score })}
                  />
                  <Field
                    kind="number"
                    label="Corte da 1ª chamada"
                    value={d.cutoff}
                    set={(cutoff) => set({ cutoff })}
                  />
                  <Field
                    kind="number"
                    label="Último convocado"
                    value={d.last}
                    set={(last) => set({ last })}
                  />
                </div>
                <div className="callout mt-4">
                  {competitiveness(d)}. O histórico não garante aprovação.
                </div>
              </details>
            </div>
            <div className="end">
              <button className="btn secondary" type="button" onClick={() => setDraft(undefined)}>
                Cancelar
              </button>
              <button disabled={!d.name.trim()} className="btn primary">
                Salvar processo
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
