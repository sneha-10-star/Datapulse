import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { STEP_TYPES, defaultParams } from '../utils/steps'
import { Button, inputClass } from './ui'

const ALLOW_REPEAT = ['fill_missing'] // can be used more than once (e.g. median for numbers, mode for text)

function ParamEditor({ def, params, onChange, columns }) {
  if (def.showIf && !def.showIf(params)) return null
  const value = params[def.key]

  if (def.kind === 'select') {
    return (
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-slate-300">{def.label}</span>
        <select className={inputClass} value={value ?? def.default} onChange={(e) => onChange({ ...params, [def.key]: e.target.value })}>
          {def.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    )
  }

  if (def.kind === 'number' || def.kind === 'text') {
    return (
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-slate-300">{def.label}</span>
        <input
          className={inputClass}
          type={def.kind === 'number' ? 'number' : 'text'}
          step={def.kind === 'number' ? 'any' : undefined}
          value={value ?? ''}
          onChange={(e) => onChange({ ...params, [def.key]: e.target.value })}
        />
      </label>
    )
  }

  // columns picker
  const available = columns.filter((c) => !def.filter || c.type === def.filter)
  const selected = value || []
  const toggle = (name) =>
    onChange({ ...params, [def.key]: selected.includes(name) ? selected.filter((n) => n !== name) : [...selected, name] })

  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium text-slate-300">{def.label}</span>
      {available.length === 0 ? (
        <p className="text-xs text-slate-500">No matching columns in this dataset.</p>
      ) : (
        <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
          {available.map((c) => {
            const on = selected.includes(c.name)
            return (
              <button
                type="button"
                key={c.name}
                onClick={() => toggle(c.name)}
                className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                  on
                    ? 'border-indigo-400 bg-indigo-500/20 text-white shadow-[0_0_12px_rgba(99,102,241,0.35)]'
                    : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                {c.name}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function StepBuilder({ steps, onChange, columns }) {
  const [adding, setAdding] = useState('fill_missing')
  const [notice, setNotice] = useState('')

  const addStep = () => {
    if (!ALLOW_REPEAT.includes(adding) && steps.some((s) => s.type === adding)) {
      setNotice(`"${STEP_TYPES[adding].label}" is already in your list. Edit that step instead of adding it again.`)
      return
    }
    setNotice('')
    onChange([...steps, { type: adding, params: defaultParams(adding) }])
  }

  const updateParams = (index, params) => onChange(steps.map((s, i) => (i === index ? { ...s, params } : s)))
  const remove = (index) => {
    setNotice('')
    onChange(steps.filter((_, i) => i !== index))
  }
  const move = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= steps.length) return
    const next = [...steps]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <select
          className={inputClass}
          value={adding}
          onChange={(e) => {
            setAdding(e.target.value)
            setNotice('')
          }}
        >
          {Object.entries(STEP_TYPES).map(([key, def]) => (
            <option key={key} value={key}>
              {def.label}
              {!ALLOW_REPEAT.includes(key) && steps.some((s) => s.type === key) ? ' (already added)' : ''}
            </option>
          ))}
        </select>
        <Button type="button" variant="secondary" className="shrink-0" onClick={addStep}>
          <Plus className="h-4 w-4" /> Add step
        </Button>
      </div>
      <p className="mt-2 text-xs text-slate-500">{STEP_TYPES[adding].description}</p>
      {notice && <p className="mt-2 text-xs text-amber-300">{notice}</p>}

      <ol className="mt-5 space-y-3">
        {steps.length === 0 && (
          <li className="rounded-xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-slate-500">
            No steps yet. Add your first cleaning step above.
          </li>
        )}
        {steps.map((step, index) => {
          const def = STEP_TYPES[step.type]
          return (
            <li key={index} className="rounded-xl border border-white/10 bg-[#0b0f1c] p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-xs font-bold text-indigo-200">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{def.label}</p>
                    <p className="text-xs text-slate-500">{def.description}</p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" onClick={() => move(index, -1)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Move up">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => move(index, 1)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Move down">
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => remove(index)} className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/10" aria-label="Remove step">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {def.params.length > 0 && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {def.params.map((p) => (
                    <div key={p.key} className={p.kind === 'columns' ? 'sm:col-span-2' : ''}>
                      <ParamEditor def={p} params={step.params} onChange={(params) => updateParams(index, params)} columns={columns} />
                    </div>
                  ))}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}