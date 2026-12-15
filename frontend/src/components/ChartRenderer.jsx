import { useId } from 'react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from 'recharts'

// One colour family (indigo to violet), softer than before
export const MAIN = '#7c83f0'
export const PALETTE = ['#6366f1', '#8b8ff5', '#4f46e5', '#a5a9f8', '#7c3aed', '#c0c3fb', '#4338ca', '#9d8cf5']

const axisTick = { fill: '#94a3b8', fontSize: 11 }
const tooltipStyle = { background: '#0a0e1a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, color: '#fff' }
const short = (v) => {
  const s = String(v)
  return s.length > 12 ? `${s.slice(0, 11)}…` : s
}
const compact = (v) => new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(v)

export default function ChartRenderer({ type, data, xLabel, yLabel, height = 280 }) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '')

  if (!data || data.length === 0) {
    return <p className="py-10 text-center text-sm text-slate-500">No data to display.</p>
  }

  const grid = <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
  const yAxis = <YAxis tick={axisTick} axisLine={false} tickLine={false} width={46} tickFormatter={compact} />
  const tooltip = <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={tooltipStyle} labelStyle={{ color: '#e2e8f0' }} itemStyle={{ color: '#fff' }} />
  const rotate = data.length > 6
  const categoryAxis = (
    <XAxis
      dataKey="name"
      tick={axisTick}
      axisLine={false}
      tickLine={false}
      interval={0}
      angle={rotate ? -30 : 0}
      textAnchor={rotate ? 'end' : 'middle'}
      height={rotate ? 56 : 28}
      tickFormatter={short}
    />
  )
  const trendAxis = <XAxis dataKey="name" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} tickFormatter={short} />
  const gradient = (
    <defs>
      <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={MAIN} stopOpacity={0.9} />
        <stop offset="100%" stopColor={MAIN} stopOpacity={0.5} />
      </linearGradient>
    </defs>
  )
  const margin = { top: 8, right: 12, bottom: 4, left: 0 }

  let chart
  if (type === 'pie') {
    const total = data.reduce((sum, d) => sum + (d.value || 0), 0)
    chart = (
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={0}
          outerRadius="80%"
          stroke="#0b0f1c"
          strokeWidth={2}
          isAnimationActive={false}
        >
          {data.map((_, i) => (
            <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={tooltipStyle}
          itemStyle={{ color: '#fff' }}
          formatter={(v, n) => [`${compact(v)} (${total ? Math.round((v / total) * 100) : 0}%)`, n]}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span style={{ color: '#cbd5e1' }}>{short(v)}</span>} />
      </PieChart>
    )
  } else if (type === 'scatter') {
    chart = (
      <ScatterChart margin={margin}>
        <CartesianGrid stroke="rgba(255,255,255,0.05)" />
        <XAxis type="number" dataKey="x" name={xLabel || 'x'} tick={axisTick} axisLine={false} tickLine={false} tickFormatter={compact} />
        <YAxis type="number" dataKey="y" name={yLabel || 'y'} tick={axisTick} axisLine={false} tickLine={false} width={46} tickFormatter={compact} />
        <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={tooltipStyle} itemStyle={{ color: '#fff' }} />
        <Scatter data={data} fill={MAIN} fillOpacity={0.6} isAnimationActive={false} />
      </ScatterChart>
    )
  } else if (type === 'line') {
    chart = (
      <LineChart data={data} margin={margin}>
        {grid}
        {trendAxis}
        {yAxis}
        {tooltip}
        <Line type="monotone" dataKey="value" stroke={MAIN} strokeWidth={2} dot={data.length <= 30} isAnimationActive={false} />
      </LineChart>
    )
  } else if (type === 'area') {
    chart = (
      <AreaChart data={data} margin={margin}>
        {gradient}
        {grid}
        {trendAxis}
        {yAxis}
        {tooltip}
        <Area type="monotone" dataKey="value" stroke={MAIN} strokeWidth={2} fill={`url(#${gid})`} fillOpacity={0.35} isAnimationActive={false} />
      </AreaChart>
    )
  } else {
    chart = (
      <BarChart data={data} margin={margin} barCategoryGap={type === 'histogram' ? '3%' : '20%'}>
        {gradient}
        {grid}
        {categoryAxis}
        {yAxis}
        {tooltip}
        <Bar dataKey="value" fill={`url(#${gid})`} radius={[6, 6, 0, 0]} isAnimationActive={false} />
      </BarChart>
    )
  }

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {chart}
      </ResponsiveContainer>
    </div>
  )
}