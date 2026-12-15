import warnings

import numpy as np
import pandas as pd

from app.services.analysis_service import column_kind, is_numeric


class ChartError(Exception):
    pass


AGG_LABELS = {
    "count": "Count",
    "sum": "Total",
    "mean": "Average",
    "median": "Median",
    "min": "Minimum",
    "max": "Maximum",
}


def _f(value) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if not np.isfinite(number):
        return None
    return round(number, 4)


def _label(value) -> str:
    try:
        return f"{float(value):.4g}"
    except (TypeError, ValueError):
        return str(value)


def _name(key) -> str:
    if isinstance(key, (float, np.floating)):
        return _label(key)
    return str(key)[:40]


def _to_datetime(series: pd.Series) -> pd.Series:
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return pd.to_datetime(series, errors="coerce")


def is_date_column(series: pd.Series) -> bool:
    if pd.api.types.is_datetime64_any_dtype(series):
        return True
    if is_numeric(series) or pd.api.types.is_bool_dtype(series):
        return False
    sample = series.dropna().astype(str).head(200)
    if len(sample) < 3:
        return False
    return bool(_to_datetime(sample).notna().mean() >= 0.9)


def describe_columns(df: pd.DataFrame) -> list[dict]:
    return [
        {"name": str(c), "kind": "date" if is_date_column(df[c]) else column_kind(df[c])}
        for c in df.columns
    ]


def _grouped(keys: pd.Series, values: pd.Series | None, agg: str) -> pd.Series:
    if values is None or agg == "count":
        return keys.value_counts(dropna=True)
    frame = pd.DataFrame({"k": keys, "v": values}).dropna(subset=["k"])
    return getattr(frame.groupby("k")["v"], agg)()


def _histogram(df: pd.DataFrame, x: str) -> dict:
    if not is_numeric(df[x]):
        raise ChartError(f"A histogram needs a numeric column, but '{x}' is not numeric.")
    values = df[x].dropna().astype(float)
    values = values[np.isfinite(values)]
    if values.empty:
        raise ChartError("There are no numeric values to plot.")
    bins = int(min(12, max(3, values.nunique())))
    counts, edges = np.histogram(values, bins=bins)
    data = [
        {"name": f"{_label(edges[i])} to {_label(edges[i + 1])}", "value": int(counts[i])}
        for i in range(len(counts))
    ]
    return {"data": data, "x_label": x, "y_label": "Count"}


def _scatter(df: pd.DataFrame, x: str, y: str | None) -> dict:
    if not y:
        raise ChartError("A scatter plot needs two numeric columns (X and Y).")
    if not (is_numeric(df[x]) and is_numeric(df[y])):
        raise ChartError("Both columns of a scatter plot must be numeric.")
    points = df[[x, y]].dropna().astype(float)
    points = points[np.isfinite(points).all(axis=1)]
    if points.empty:
        raise ChartError("There are no rows with values in both columns.")
    if len(points) > 500:
        points = points.sample(500, random_state=1)
    data = [{"x": round(a, 4), "y": round(b, 4)} for a, b in zip(points[x], points[y])]
    return {"data": data, "x_label": x, "y_label": y}


def _line_series(df: pd.DataFrame, x: str, values: pd.Series | None, agg: str, top_n: int) -> pd.Series:
    s = df[x]

    if is_date_column(s):
        d = _to_datetime(s)
        valid = d.notna()
        if not valid.any():
            raise ChartError(f"No valid dates were found in '{x}'.")
        span = (d[valid].max() - d[valid].min()).days
        freq = "D" if span <= 90 else "M" if span <= 1500 else "Y"
        keys = d[valid].dt.to_period(freq).astype(str)
        vals = values[valid] if values is not None else None
        return _grouped(keys, vals, agg).dropna().sort_index().tail(120)

    if is_numeric(s):
        valid = s.notna()
        if s[valid].nunique() > 60:
            codes = pd.cut(s[valid], bins=30, labels=False)
            edges = np.linspace(float(s[valid].min()), float(s[valid].max()), 31)
            mids = (edges[:-1] + edges[1:]) / 2
            keys = codes.map(lambda c: float(mids[int(c)]))
        else:
            keys = s[valid]
        vals = values[valid] if values is not None else None
        return _grouped(keys, vals, agg).dropna().sort_index().tail(120)

    series = _grouped(s, values, agg).dropna().sort_values(ascending=False).head(top_n)
    return series.sort_index()


def build_chart(df: pd.DataFrame, spec: dict) -> dict:
    """Turn a chart specification into plot-ready data. Raises ChartError for bad input."""
    ctype = spec["type"]
    x = spec["x"]
    y = spec.get("y") or None
    agg = spec.get("agg") or "count"
    top_n = int(spec.get("top_n") or 10)

    if x not in df.columns:
        raise ChartError(f"Column '{x}' does not exist in this dataset.")
    if y is not None and y not in df.columns:
        raise ChartError(f"Column '{y}' does not exist in this dataset.")

    if ctype == "histogram":
        return _histogram(df, x)
    if ctype == "scatter":
        return _scatter(df, x, y)

    if agg != "count":
        if y is None:
            raise ChartError("Pick a numeric column for the Y axis, or set the calculation to Count.")
        if not is_numeric(df[y]):
            raise ChartError(f"'{y}' is not numeric. Choose a numeric column or use Count.")
    use_y = y is not None and agg != "count"
    values = df[y] if use_y else None
    y_label = f"{AGG_LABELS[agg]} of {y}" if use_y else "Count"

    if ctype in ("bar", "pie"):
        series = _grouped(df[x], values, agg).dropna().sort_values(ascending=False)
        if ctype == "pie":
            series = series[series > 0]
        series = series.head(top_n)
    else:
        series = _line_series(df, x, values, agg, top_n)

    if series.empty:
        raise ChartError("There is no data to plot for these columns.")

    data = [{"name": _name(k), "value": _f(v)} for k, v in series.items()]
    data = [d for d in data if d["value"] is not None]
    if not data:
        raise ChartError("There is no data to plot for these columns.")
    return {"data": data, "x_label": x, "y_label": y_label}


def _is_identifier(name: str, s: pd.Series) -> bool:
    lname = str(name).strip().lower()
    if lname == "id" or lname.endswith("_id") or lname.endswith(" id"):
        return True
    non_null = int(s.notna().sum())
    return bool(
        non_null > 5
        and s.nunique() == non_null
        and pd.api.types.is_integer_dtype(s)
        and s.is_monotonic_increasing
    )


def suggest_charts(df: pd.DataFrame, limit: int = 12) -> list[dict]:
    """Rule-based chart suggestions based on the type of every column."""
    rows = len(df)
    kinds = {c: ("date" if is_date_column(df[c]) else column_kind(df[c])) for c in df.columns}

    numeric = [
        c for c in df.columns
        if kinds[c] == "numeric" and df[c].nunique(dropna=True) > 1 and not _is_identifier(c, df[c])
    ]
    dates = [c for c in df.columns if kinds[c] == "date"]
    cats = []
    for c in df.columns:
        if kinds[c] in ("text", "boolean"):
            n = df[c].nunique(dropna=True)
            if 2 <= n <= 30 and n <= max(rows * 0.6, 2):
                cats.append(c)

    specs: list[dict] = []

    def add(ctype, x, y, agg, title, reason, top_n=10):
        specs.append({"type": ctype, "x": x, "y": y, "agg": agg, "top_n": top_n, "title": title, "reason": reason})

    if dates:
        d = dates[0]
        add("line", d, None, "count", f"Records over time ({d})",
            f"'{d}' contains dates, so a line chart shows how activity changes over time.")
        for n in numeric[:2]:
            add("line", d, n, "sum", f"Total {n} over time",
                f"Combines the date column '{d}' with '{n}' to reveal trends.")

    for c in cats[:3]:
        n = df[c].nunique(dropna=True)
        add("bar", c, None, "count", f"Records by {c}",
            f"'{c}' has {n} distinct categories, so a bar chart compares how common each one is.")
    for c in cats:
        n = df[c].nunique(dropna=True)
        if n <= 6:
            add("pie", c, None, "count", f"Share of {c}",
                f"'{c}' has only {n} categories, so a pie chart shows each one's share of the whole.")
            break

    for n in numeric[:4]:
        add("histogram", n, None, "count", f"Distribution of {n}",
            f"Shows how the values of '{n}' are spread and makes skew or outliers easy to spot.")

    for c in cats[:2]:
        for n in numeric[:2]:
            add("bar", c, n, "mean", f"Average {n} by {c}",
                f"Compares the average '{n}' across the groups in '{c}'.")

    if len(numeric) >= 2:
        corr = df[numeric].corr()
        pairs = []
        for i in range(len(numeric)):
            for j in range(i + 1, len(numeric)):
                value = corr.iloc[i, j]
                if pd.notna(value) and abs(value) >= 0.3:
                    pairs.append((abs(value), numeric[i], numeric[j], float(value)))
        pairs.sort(reverse=True)
        for _, a, b, value in pairs[:2]:
            add("scatter", a, b, "count", f"{b} vs {a}",
                f"'{a}' and '{b}' are correlated ({value:.2f}), so a scatter plot shows how they move together.")

    results = []
    for i, spec in enumerate(specs):
        if len(results) >= limit:
            break
        try:
            built = build_chart(df, spec)
        except Exception:
            continue
        results.append({**spec, "id": f"s{i}", **built})
    return results