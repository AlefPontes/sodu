import { moneyFields, timeFields, readNum, round, decimal, brl, dateLabel } from './model.ts'
import type { Journey, Campus, Route } from './model.ts'

export function estimate(j: Journey, a: Campus) {
  const c = a.cost
  const amounts = (Object.keys(moneyFields) as (keyof typeof moneyFields)[]).map((k) => c[k])
  const hours = (Object.keys(timeFields) as (keyof typeof timeFields)[]).map((k) => c[k])
  const sum = (values: string[]) => round(values.reduce((n, v) => n + readNum(v), 0))
  const gross = amounts.some(Boolean) ? sum(amounts) : null
  const monthly = gross === null ? null : Math.max(0, round(gross - readNum(c.aid)))
  const conditional =
    monthly === null || !c.conditional ? null : Math.max(0, round(monthly - readNum(c.conditional)))
  const total =
    monthly === null || !readNum(a.semesters)
      ? null
      : round(readNum(a.semesters) * 6 * monthly + readNum(c.initial))
  const free = hours.some(Boolean) ? round(168 - sum(hours)) : null
  const excess =
    monthly !== null && j.profile.ceiling !== ''
      ? round(monthly - readNum(j.profile.ceiling))
      : null
  const partial = amounts.some((v) => !v)
  const status =
    excess === null
      ? monthly === null
        ? c.importedStatus
        : ''
      : excess > 0
        ? brl(excess) + ' acima do limite'
        : partial
          ? 'Dentro do limite até agora (parcial)'
          : 'Dentro do orçamento'
  const blocked =
    a.blocked ||
    (excess !== null && excess > 0 && j.profile.strict
      ? 'Excede o teto mensal obrigatório em ' + brl(excess)
      : '')
  return {
    gross,
    monthly,
    total,
    conditional,
    free,
    status,
    blocked,
    partial,
    partialHours: hours.some((v) => !v),
    monthLabel: monthly === null ? c.importedCost || '—' : brl(monthly),
    totalLabel: total === null ? (monthly === null && c.importedTotal) || '—' : brl(total),
    freeLabel: free === null ? c.importedTime || '—' : decimal(free) + ' h',
  }
}
export function baseline(j: Journey) {
  return j.campuses
    .filter((a) => !estimate(j, a).partial && a.cost.initial)
    .map((a) => ({ a, total: estimate(j, a).total }))
    .filter((x) => x.total !== null)
    .sort((a, b) => a.total! - b.total!)[0]
}
export function competitiveness(r: Route) {
  if (r.eligibility === 'Não') return 'Fora da modalidade'
  if (r.min === 'Risco') return 'Risco de eliminação'
  if (r.eligibility !== 'Sim' || r.min !== 'Sim') return 'Verifique os requisitos'
  if (!r.score || !r.cutoff) return r.competition || 'Sem referência'
  if (readNum(r.score) >= readNum(r.cutoff)) return 'Atinge o corte de referência'
  if (!r.last) return 'Abaixo da 1ª chamada'
  return readNum(r.score) >= readNum(r.last)
    ? 'Na faixa da lista de espera'
    : 'Abaixo do último convocado'
}
export function timeline(j: Journey) {
  return j.campuses
    .flatMap((a) => a.routes.map((r) => ({ a, r })))
    .sort((x, y) => (x.r.date || '9999').localeCompare(y.r.date || '9999'))
}
export const routeLabel = (r: Route) =>
  [r.name, r.event, dateLabel(r.date), r.status, competitiveness(r), r.action]
    .filter(Boolean)
    .join(' · ')

export function percentages(weights: number[]) {
  const sum = weights.reduce((acc, v) => acc + v, 0)
  if (!sum) return weights.map(() => 0)
  const exact = weights.map((w) => (w * 100) / sum)
  const values = exact.map(Math.floor)
  const rest = 100 - values.reduce((a, b) => a + b, 0)
  exact
    .map((n, i) => ({ i, frac: n - values[i] }))
    .sort((a, b) => b.frac - a.frac)
    .slice(0, rest)
    .forEach((x) => values[x.i]++)
  return values
}
export function evaluate(j: Journey) {
  const p = percentages(j.weights)
  return j.campuses.map((a) => {
    const low = round(a.ratings.reduce<number>((n, x, i) => n + (x ?? 0) * p[i], 0) / 100)
    const missing = p.reduce((n, w, i) => n + (a.ratings[i] === null ? w : 0), 0)
    const high = round(low + missing)
    const blocked = estimate(j, a).blocked
    const score =
      !p.some(Boolean) || missing === 100
        ? 'Sem avaliação'
        : missing
          ? decimal(low) + '–' + decimal(high)
          : decimal(low)
    return { a, blocked, low, high, missing, score: blocked ? 'Fora da seleção' : score }
  })
}
export function ties(j: Journey) {
  const rows = evaluate(j).filter((r) => !r.blocked && r.missing < 100)
  return rows.flatMap((x, i) =>
    rows
      .slice(i + 1)
      .filter((y) => round(Math.max(x.low, y.low) - Math.min(x.high, y.high)) <= 5)
      .map((y) => [x.a, y.a]),
  )
}

// Compare only fully rated options pursuing the same course. An unknown score
// cannot serve as evidence for dominance or a change of the leading option.
export function sensitivity(j: Journey) {
  const active = evaluate(j).filter((r) => !r.blocked)
  if (
    active.length < 2 ||
    new Set(active.map((r) => r.a.courseId)).size !== 1 ||
    active.some((r) => r.a.ratings.includes(null))
  )
    return null
  const all = active.map((r) => r.a)
  const weights = percentages(j.weights)
  const pareto = all.filter(
    (x) =>
      !all.some(
        (y) =>
          weights.every((w, i) => !w || y.ratings[i]! >= x.ratings[i]!) &&
          weights.some((w, i) => w > 0 && y.ratings[i]! > x.ratings[i]!),
      ),
  )
  const leaders = (w: number[]) => {
    const scores = all.map((a) => a.ratings.reduce<number>((n, v, k) => n + v! * w[k], 0) / 100)
    return all.filter((_, i) => round(Math.max(...scores) - scores[i]) <= 5)
  }
  const base = leaders(weights)
  const changes = []
  let count = 0
  for (const [i, weight] of weights.entries()) {
    for (const delta of [-10, 10]) {
      const target = weight + delta
      if (target < 0 || target > 100) continue
      const rest = weights.reduce((t, w, k) => (k === i ? t : t + w), 0)
      const scenario = percentages(
        weights.map((w, k) =>
          i === k
            ? target
            : rest
              ? (w * (100 - target)) / rest
              : (100 - target) / (weights.length - 1),
        ),
      )
      const top = leaders(scenario)
      count++
      if (base.map((a) => a.id).join() !== top.map((a) => a.id).join())
        changes.push({ i, target, top })
    }
  }
  return { pareto, base, changes, count }
}
