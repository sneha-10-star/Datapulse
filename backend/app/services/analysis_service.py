import numpy as np
import pandas as pd


def _num(value):
    """Convert numpy/pandas numbers into JSON-safe floats (NaN/inf -> None)."""
    if value is None:
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if np.isnan(number) or np.isinf(number):
        return None
    return round(number, 4)


def is_numeric(series: pd.Series) -> bool:
    return pd.api.types.is_numeric_dtype(series) and not pd.api.types.is_bool_dtype(series)


def column_kind(series: pd.Series) -> str:
    if pd.api.types.is_bool_dtype(series):
        return "boolean"
    if pd.api.types.is_numeric_dtype(series):
        return "numeric"
    if pd.api.types.is_datetime64_any_dtype(series):
        return "datetime"
    return "text"


def iqr_bounds(series: pd.Series, k: float = 1.5):
    """Return (lower, upper) outlier fences using the IQR rule, or (None, None)."""
    values = series.dropna()
    if len(values) < 4:
        return None, None
    q1, q3 = values.quantile(0.25), values.quantile(0.75)
    iqr = q3 - q1
    if iqr == 0:
        return None, None
    return q1 - k * iqr, q3 + k * iqr


def _grade(score: float) -> str:
    if score >= 90:
        return "Excellent"
    if score >= 75:
        return "Good"
    if score >= 50:
        return "Fair"
    return "Poor"


def analyze(df: pd.DataFrame) -> dict:
    rows, cols = df.shape
    total_cells = rows * cols
    missing_cells = int(df.isna().sum().sum())
    duplicate_rows = int(df.duplicated().sum()) if rows else 0

    columns, issues = [], []
    outlier_cells = numeric_cells = text_cells = whitespace_cells = 0

    for name in df.columns:
        s = df[name]
        kind = column_kind(s)
        missing = int(s.isna().sum())
        missing_pct = round(missing / rows * 100, 2) if rows else 0.0
        info = {
            "name": str(name),
            "type": kind,
            "missing": missing,
            "missing_pct": missing_pct,
            "unique": int(s.nunique(dropna=True)),
        }

        if kind == "numeric":
            numeric_cells += int(s.notna().sum())
            low, high = iqr_bounds(s)
            outliers = int(((s < low) | (s > high)).sum()) if low is not None else 0
            outlier_cells += outliers
            info.update(
                min=_num(s.min()), max=_num(s.max()), mean=_num(s.mean()),
                median=_num(s.median()), std=_num(s.std()), outliers=outliers,
            )
            if outliers:
                issues.append({
                    "severity": "high" if outliers / max(rows, 1) > 0.05 else "low",
                    "column": info["name"],
                    "message": f"{outliers} outlier value(s) detected (IQR rule).",
                    "suggestion": "Review them, then remove or cap outliers.",
                })
        elif kind == "text":
            text = s.dropna().astype(str)
            text_cells += len(text)
            whitespace = int((text != text.str.strip()).sum())
            whitespace_cells += whitespace
            info["whitespace_issues"] = whitespace
            top = text.value_counts().head(5)
            info["top_values"] = [
                {"value": str(v).replace("\x00", "")[:60], "count": int(c)} for v, c in top.items()
            ]
            if whitespace:
                issues.append({
                    "severity": "low",
                    "column": info["name"],
                    "message": f"{whitespace} value(s) have extra leading/trailing spaces.",
                    "suggestion": "Apply 'Trim whitespace'.",
                })
            normalized = text.str.strip().str.lower()
            if len(text) and text.nunique() > normalized.nunique():
                issues.append({
                    "severity": "low",
                    "column": info["name"],
                    "message": "Same values appear with different capitalisation or spacing.",
                    "suggestion": "Apply 'Trim whitespace' and 'Change text case'.",
                })

        if missing:
            numeric = kind == "numeric"
            suggestion = "Consider dropping this column." if missing_pct > 50 else (
                "Fill with the median." if numeric else "Fill with the most frequent value."
            )
            issues.append({
                "severity": "high" if missing_pct > 30 else "medium" if missing_pct > 5 else "low",
                "column": info["name"],
                "message": f"{missing} missing value(s) ({missing_pct}%).",
                "suggestion": suggestion,
            })
        columns.append(info)

    if duplicate_rows:
        pct = round(duplicate_rows / rows * 100, 2)
        issues.append({
            "severity": "high" if pct > 5 else "medium",
            "column": None,
            "message": f"{duplicate_rows} duplicate row(s) ({pct}%).",
            "suggestion": "Apply 'Remove duplicate rows'.",
        })

    completeness = 1 - missing_cells / total_cells if total_cells else 1
    uniqueness = 1 - duplicate_rows / rows if rows else 1
    validity = 1 - outlier_cells / numeric_cells if numeric_cells else 1
    consistency = 1 - min(1, whitespace_cells / text_cells) if text_cells else 1
    score = round(100 * (0.40 * completeness + 0.25 * uniqueness + 0.20 * validity + 0.15 * consistency), 2)

    order = {"high": 0, "medium": 1, "low": 2}
    issues.sort(key=lambda i: order[i["severity"]])

    return {
        "score": score,
        "grade": _grade(score),
        "summary": {
            "rows": rows,
            "columns": cols,
            "total_cells": total_cells,
            "missing_cells": missing_cells,
            "missing_pct": round(missing_cells / total_cells * 100, 2) if total_cells else 0.0,
            "duplicate_rows": duplicate_rows,
            "duplicate_pct": round(duplicate_rows / rows * 100, 2) if rows else 0.0,
            "outlier_cells": outlier_cells,
            "whitespace_issues": whitespace_cells,
        },
        "dimensions": {
            "completeness": round(completeness * 100, 2),
            "uniqueness": round(uniqueness * 100, 2),
            "validity": round(validity * 100, 2),
            "consistency": round(consistency * 100, 2),
        },
        "columns": columns,
        "issues": issues,
    }