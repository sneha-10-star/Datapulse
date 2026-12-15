import re

import pandas as pd

from app.services.analysis_service import iqr_bounds, is_numeric


class StepError(Exception):
    pass


def _is_text(s: pd.Series) -> bool:
    return not (
        pd.api.types.is_numeric_dtype(s)
        or pd.api.types.is_bool_dtype(s)
        or pd.api.types.is_datetime64_any_dtype(s)
    )


def _cols(df, params, kind=None):
    requested = params.get("columns") or []
    if requested:
        unknown = [c for c in requested if c not in df.columns]
        if unknown:
            raise StepError(f"Unknown column(s): {', '.join(map(str, unknown))}")
        cols = list(requested)
    else:
        cols = list(df.columns)
    if kind == "numeric":
        cols = [c for c in cols if is_numeric(df[c])]
    elif kind == "text":
        cols = [c for c in cols if _is_text(df[c])]
    return cols


def _drop_duplicates(df, p):
    subset = _cols(df, p) if p.get("columns") else None
    out = df.drop_duplicates(subset=subset)
    return out, f"Removed {len(df) - len(out)} duplicate row(s)."


def _drop_missing_rows(df, p):
    out = df.dropna(subset=_cols(df, p))
    return out, f"Dropped {len(df) - len(out)} row(s) containing missing values."


def _drop_columns(df, p):
    cols = p.get("columns") or []
    if not cols:
        raise StepError("Select at least one column to drop.")
    _cols(df, p)
    return df.drop(columns=cols), f"Dropped column(s): {', '.join(map(str, cols))}."


def _drop_high_missing_columns(df, p):
    threshold = float(p.get("threshold", 50))
    pct = df.isna().mean() * 100
    drop = pct[pct > threshold].index.tolist()
    return df.drop(columns=drop), f"Dropped {len(drop)} column(s) with more than {threshold:g}% missing values."


def _fill_missing(df, p):
    strategy = p.get("strategy", "median")
    cols = _cols(df, p)
    raw = p.get("value")
    if strategy == "constant" and (raw is None or str(raw) == ""):
        raise StepError("Enter a value for the 'constant' strategy.")
    if strategy not in ("mean", "median", "mode", "constant", "ffill", "bfill"):
        raise StepError(f"Unknown fill strategy '{strategy}'.")

    out = df.copy()
    filled = 0
    for c in cols:
        s = out[c]
        before = int(s.isna().sum())
        if before == 0:
            continue
        if strategy in ("mean", "median"):
            if not is_numeric(s):
                continue
            out[c] = s.fillna(s.mean() if strategy == "mean" else s.median())
        elif strategy == "mode":
            mode = s.mode(dropna=True)
            if mode.empty:
                continue
            out[c] = s.fillna(mode.iloc[0])
        elif strategy == "constant":
            value = raw
            if is_numeric(s):
                try:
                    value = float(raw)
                except ValueError:
                    raise StepError(f"Column '{c}' is numeric but '{raw}' is not a number.") from None
            out[c] = s.fillna(value)
        elif strategy == "ffill":
            out[c] = s.ffill()
        else:
            out[c] = s.bfill()
        filled += before - int(out[c].isna().sum())
    return out, f"Filled {filled} missing value(s) using {strategy}."


def _trim_whitespace(df, p):
    out = df.copy()
    changed = 0
    for c in _cols(df, p, "text"):
        s = out[c]
        mask = s.notna()
        original = s[mask].astype(str)
        cleaned = original.str.replace(r"\s+", " ", regex=True).str.strip()
        changed += int((original != cleaned).sum())
        out.loc[mask, c] = cleaned
    return out, f"Trimmed whitespace in {changed} value(s)."


def _change_case(df, p):
    mode = p.get("mode", "lower")
    if mode not in ("lower", "upper", "title"):
        raise StepError("Case must be lower, upper or title.")
    out = df.copy()
    changed = 0
    for c in _cols(df, p, "text"):
        s = out[c]
        mask = s.notna()
        original = s[mask].astype(str)
        converted = getattr(original.str, mode)()
        changed += int((original != converted).sum())
        out.loc[mask, c] = converted
    return out, f"Converted {changed} value(s) to {mode} case."


def _remove_outliers(df, p):
    k = float(p.get("multiplier", 1.5))
    keep = pd.Series(True, index=df.index)
    for c in _cols(df, p, "numeric"):
        low, high = iqr_bounds(df[c], k)
        if low is None:
            continue
        keep &= ~((df[c] < low) | (df[c] > high))
    out = df[keep]
    return out, f"Removed {len(df) - len(out)} row(s) containing outliers."


def _clip_outliers(df, p):
    k = float(p.get("multiplier", 1.5))
    out = df.copy()
    capped = 0
    for c in _cols(df, p, "numeric"):
        low, high = iqr_bounds(out[c], k)
        if low is None:
            continue
        capped += int(((out[c] < low) | (out[c] > high)).sum())
        out[c] = out[c].clip(lower=low, upper=high)
    return out, f"Capped {capped} outlier value(s) to the IQR limits."


def _standardize_column_names(df, p):
    names, seen = [], {}
    for i, c in enumerate(df.columns, start=1):
        base = re.sub(r"[^0-9a-zA-Z]+", "_", str(c).strip()).strip("_").lower() or f"column_{i}"
        seen[base] = seen.get(base, 0) + 1
        names.append(base if seen[base] == 1 else f"{base}_{seen[base]}")
    out = df.copy()
    out.columns = names
    return out, "Standardised column names to snake_case."


REGISTRY = {
    "drop_duplicates": _drop_duplicates,
    "drop_missing_rows": _drop_missing_rows,
    "drop_columns": _drop_columns,
    "drop_high_missing_columns": _drop_high_missing_columns,
    "fill_missing": _fill_missing,
    "trim_whitespace": _trim_whitespace,
    "change_case": _change_case,
    "remove_outliers": _remove_outliers,
    "clip_outliers": _clip_outliers,
    "standardize_column_names": _standardize_column_names,
}


REPEATABLE = {"fill_missing"}


def validate_step_types(steps: list[dict]) -> None:
    seen = set()
    for i, step in enumerate(steps, start=1):
        stype = step.get("type")
        if stype not in REGISTRY:
            raise StepError(f"Step {i}: unknown operation '{stype}'.")
        if stype in seen and stype not in REPEATABLE:
            raise StepError(f"Step {i}: '{stype}' is already used. Each step can be added only once.")
        seen.add(stype)
def apply_steps(df: pd.DataFrame, steps: list[dict]):
    """Apply cleaning steps in order. Returns (new_dataframe, logs). Raises StepError."""
    validate_step_types(steps)
    logs = []
    current = df
    for i, step in enumerate(steps, start=1):
        stype = step["type"]
        params = step.get("params") or {}
        rows_before = len(current)
        try:
            current, message = REGISTRY[stype](current, params)
        except StepError as exc:
            raise StepError(f"Step {i} ({stype}): {exc}") from None
        except Exception:
            raise StepError(f"Step {i} ({stype}) could not be applied to this data.") from None
        if current.shape[1] == 0:
            raise StepError(f"Step {i} ({stype}) would remove every column.")
        if rows_before > 0 and len(current) == 0:
            raise StepError(f"Step {i} ({stype}) would remove every row.")
        logs.append({
            "step": i,
            "type": stype,
            "message": message,
            "rows_before": rows_before,
            "rows_after": len(current),
        })
    return current.reset_index(drop=True), logs