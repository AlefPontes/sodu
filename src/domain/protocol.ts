import { parse } from 'yaml'
export const roots = [
  'FICHA_PERFIL_SODU_V1',
  'HANDOFF_MODULO_02',
  'HANDOFF_MODULO_03',
  'HANDOFF_MODULO_04',
  'HANDOFF_MODULO_05',
  'REGISTRO_DECISAO_SODU_V1',
]
type Dict = Record<string, unknown>
const obj = (v: unknown): Dict =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Dict) : {}
const clean = (t: string) =>
  t
    .replace(/^\uFEFF/, '')
    .replace(/\r/g, '')
    .trim()
export function extract(text: string): Dict {
  const raw = clean(text)
  const first = raw.search(
    /^ *(FICHA_PERFIL_SODU_V1|HANDOFF_MODULO_0[2-5]|REGISTRO_DECISAO_SODU_V1) *:/m,
  )
  if (first < 0) {
    const start = raw.search(/^#*\s*FICHA_PERFIL_SODU_V1\s*$/m)
    if (start < 0)
      throw Error(
        'Não encontrei o bloco do SODU. Cole a ficha completa ou a resposta com o bloco YAML final.',
      )
    return {
      [roots[0]]: raw
        .slice(start)
        .split(/^\s*```/m)[0]
        .trim(),
    }
  }
  const block = raw
    .slice(first)
    .split(/^\s*```/m)[0]
    .trim()
  try {
    return obj(parse(block, { maxAliasCount: 0, prettyErrors: false }))
  } catch {
    throw Error(
      'O YAML está incompleto ou mal formatado. Confira a indentação e copie o bloco inteiro.',
    )
  }
}

// Keep the original evidence and metadata not covered by the shorter form.
// For lists with identifiers, only carry forward fields of surviving records.
function merge(previous: unknown, current: unknown): unknown {
  if (Array.isArray(current)) {
    const rows = Array.isArray(previous) ? previous : []
    return current.map((entry) => {
      const record = obj(entry)
      const key = ['id', 'rota_id', 'criterio'].find((name) => name in record)
      if (!key) return entry
      return merge(
        rows.find((v) => obj(v)[key] === record[key]),
        entry,
      )
    })
  }
  if (current === null || typeof current !== 'object') return current
  const old = obj(previous)
  const entries = Object.entries(obj(current)).map(([name, value]) => [
    name,
    merge(old[name], value),
  ])
  return { ...old, ...Object.fromEntries(entries) }
}
export function withOriginal(raw: string | undefined, i: number, current: unknown) {
  if (!raw || !i) return current
  try {
    const prior = obj(extract(raw)[roots[i]])
    const combined = obj(merge(prior, current))
    for (const key of ['data_referencia', 'busca_web_usada', 'data_decisao']) {
      if (key in prior) combined[key] = prior[key]
    }
    if (i === 5 && prior.criterios_e_pesos_base)
      combined.criterios_importados = prior.criterios_importados ?? prior.criterios_e_pesos_base
    return combined
  } catch {
    return current
  }
}
