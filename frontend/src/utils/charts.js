export const CHART_TYPES = [
  { value: 'bar', label: 'Bar chart', hint: 'Compare values across categories.' },
  { value: 'line', label: 'Line chart', hint: 'Show a trend over time or an ordered scale.' },
  { value: 'area', label: 'Area chart', hint: 'Like a line chart, with the volume filled in.' },
  { value: 'pie', label: 'Pie chart', hint: 'Show each category’s share of the whole.' },
  { value: 'histogram', label: 'Histogram', hint: 'See how one numeric column is distributed.' },
  { value: 'scatter', label: 'Scatter plot', hint: 'Check the relationship between two numeric columns.' },
]

export const AGGS = [
  { value: 'count', label: 'Count of records' },
  { value: 'sum', label: 'Total (sum)' },
  { value: 'mean', label: 'Average' },
  { value: 'median', label: 'Median' },
  { value: 'min', label: 'Minimum' },
  { value: 'max', label: 'Maximum' },
]

export const typeLabel = (type) => CHART_TYPES.find((t) => t.value === type)?.label || type

export const uid = () => Math.random().toString(36).slice(2, 10)

export const toSpec = (c) => ({
  id: c.id,
  type: c.type,
  x: c.x,
  y: c.y || null,
  agg: c.agg || 'count',
  top_n: Number(c.top_n) || 10,
  title: c.title || null,
})

export function defaultTitle(spec) {
  const aggLabel = AGGS.find((a) => a.value === spec.agg)?.label.split(' ')[0] || ''
  if (spec.type === 'histogram') return `Distribution of ${spec.x}`
  if (spec.type === 'scatter') return `${spec.y} vs ${spec.x}`
  if (spec.y && spec.agg !== 'count') return `${aggLabel} ${spec.y} by ${spec.x}`
  return `Records by ${spec.x}`
}