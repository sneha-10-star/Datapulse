import { inputClass } from './ui'

export default function DatasetSelect({ datasets, value, onChange, label = 'Dataset' }) {
  return (
    <label className="block min-w-[240px]">
      <span className="mb-1.5 block text-sm font-medium text-slate-200">{label}</span>
      <select value={value || ''} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        <option value="" disabled>
          Select a dataset…
        </option>
        {datasets.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name} ({d.row_count.toLocaleString()} rows)
          </option>
        ))}
      </select>
    </label>
  )
}