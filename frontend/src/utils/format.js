export const formatBytes = (bytes) => {
  if (bytes == null) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

export const formatDate = (value) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '-'

export const formatNumber = (n) => (n ?? 0).toLocaleString()

export const scoreColor = (score) =>
  score == null ? '#64748b' : score >= 90 ? '#34d399' : score >= 75 ? '#38bdf8' : score >= 50 ? '#fbbf24' : '#f87171'

export const scoreLabel = (score) =>
  score == null ? 'N/A' : score >= 90 ? 'Excellent' : score >= 75 ? 'Good' : score >= 50 ? 'Fair' : 'Poor'