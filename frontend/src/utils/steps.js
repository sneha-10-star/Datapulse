// Catalog of cleaning operations. Keys must match backend/app/services/cleaning_service.py REGISTRY.
const columns = (label, filter) => ({ key: 'columns', kind: 'columns', label, filter })

export const STEP_TYPES = {
  drop_duplicates: {
    label: 'Remove duplicate rows',
    description: 'Keeps the first occurrence of every repeated row.',
    params: [columns('Compare only these columns (none selected = all columns)')],
  },
  drop_missing_rows: {
    label: 'Drop rows with missing values',
    description: 'Removes rows that have an empty value in the chosen columns.',
    params: [columns('Check these columns (none selected = all columns)')],
  },
  fill_missing: {
    label: 'Fill missing values',
    description: 'Replaces empty cells using a strategy.',
    params: [
      {
        key: 'strategy', kind: 'select', label: 'Strategy', default: 'median',
        options: [
          { value: 'mean', label: 'Mean (numeric)' },
          { value: 'median', label: 'Median (numeric)' },
          { value: 'mode', label: 'Most frequent value' },
          { value: 'constant', label: 'Constant value' },
          { value: 'ffill', label: 'Previous value (forward fill)' },
          { value: 'bfill', label: 'Next value (backward fill)' },
        ],
      },
      { key: 'value', kind: 'text', label: 'Constant value', showIf: (p) => p.strategy === 'constant' },
      columns('Apply to these columns (none selected = all columns)'),
    ],
  },
  drop_high_missing_columns: {
    label: 'Drop mostly-empty columns',
    description: 'Removes columns whose missing percentage is above a limit.',
    params: [{ key: 'threshold', kind: 'number', label: 'Drop columns missing more than (%)', default: 50 }],
  },
  drop_columns: {
    label: 'Drop columns',
    description: 'Removes the selected columns.',
    params: [columns('Columns to drop')],
  },
  trim_whitespace: {
    label: 'Trim whitespace',
    description: 'Removes extra spaces at the start, end and inside text values.',
    params: [columns('Text columns (none selected = all text columns)', 'text')],
  },
  change_case: {
    label: 'Change text case',
    description: 'Converts text to lower, upper or title case.',
    params: [
      {
        key: 'mode', kind: 'select', label: 'Case', default: 'lower',
        options: [
          { value: 'lower', label: 'lowercase' },
          { value: 'upper', label: 'UPPERCASE' },
          { value: 'title', label: 'Title Case' },
        ],
      },
      columns('Text columns (none selected = all text columns)', 'text'),
    ],
  },
  remove_outliers: {
    label: 'Remove outlier rows',
    description: 'Deletes rows with numeric outliers (IQR rule).',
    params: [
      columns('Numeric columns (none selected = all numeric columns)', 'numeric'),
      { key: 'multiplier', kind: 'number', label: 'IQR multiplier', default: 1.5 },
    ],
  },
  clip_outliers: {
    label: 'Cap outliers',
    description: 'Limits extreme numeric values to the IQR boundaries instead of deleting rows.',
    params: [
      columns('Numeric columns (none selected = all numeric columns)', 'numeric'),
      { key: 'multiplier', kind: 'number', label: 'IQR multiplier', default: 1.5 },
    ],
  },
  standardize_column_names: {
    label: 'Standardise column names',
    description: 'Converts column names to snake_case.',
    params: [],
  },
}

export const defaultParams = (type) =>
  Object.fromEntries(
    (STEP_TYPES[type]?.params || []).filter((p) => p.default !== undefined).map((p) => [p.key, p.default]),
  )

export const stepLabel = (type) => STEP_TYPES[type]?.label || type