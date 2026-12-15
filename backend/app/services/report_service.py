import csv
import io
from datetime import datetime
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

NAVY = colors.HexColor("#0b1020")
INDIGO = colors.HexColor("#4f46e5")
LIGHT = colors.HexColor("#f1f5f9")


def _fmt(value) -> str:
    return "-" if value is None else str(value)


def build_csv(dataset_name: str, report: dict, generated_at: datetime) -> str:
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["DataPulse Data Quality Report"])
    w.writerow(["Dataset", dataset_name])
    w.writerow(["Generated", generated_at.strftime("%Y-%m-%d %H:%M UTC")])
    w.writerow(["Quality score", report["score"], report["grade"]])
    w.writerow([])
    w.writerow(["Summary"])
    for key, value in report["summary"].items():
        w.writerow([key, value])
    w.writerow([])
    w.writerow(["Quality dimensions (%)"])
    for key, value in report["dimensions"].items():
        w.writerow([key, value])
    w.writerow([])
    w.writerow(["Columns"])
    w.writerow(["name", "type", "missing", "missing_pct", "unique", "outliers", "min", "max", "mean"])
    for c in report["columns"]:
        w.writerow([c["name"], c["type"], c["missing"], c["missing_pct"], c["unique"],
                    c.get("outliers", ""), c.get("min", ""), c.get("max", ""), c.get("mean", "")])
    w.writerow([])
    w.writerow(["Issues"])
    w.writerow(["severity", "column", "message", "suggestion"])
    for i in report["issues"]:
        w.writerow([i["severity"], i["column"] or "(all rows)", i["message"], i["suggestion"]])
    return "\ufeff" + out.getvalue()


def _table(data, widths):
    table = Table(data, colWidths=widths, repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#cbd5e1")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return table


def build_pdf(dataset_name: str, report: dict, generated_at: datetime) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
        topMargin=16 * mm, bottomMargin=16 * mm, title=f"DataPulse Report - {dataset_name}",
    )
    styles = getSampleStyleSheet()
    title = ParagraphStyle("title", parent=styles["Title"], textColor=NAVY, fontSize=22, alignment=0)
    h2 = ParagraphStyle("h2", parent=styles["Heading2"], textColor=INDIGO, spaceBefore=14)
    small = ParagraphStyle("small", parent=styles["BodyText"], fontSize=8, leading=10)

    score = report["score"]
    score_color = "#059669" if score >= 90 else "#0284c7" if score >= 75 else "#d97706" if score >= 50 else "#dc2626"

    story = [
        Paragraph("DataPulse Data Quality Report", title),
        Paragraph(f"Dataset: <b>{escape(dataset_name)}</b>", styles["BodyText"]),
        Paragraph(f"Generated: {generated_at.strftime('%Y-%m-%d %H:%M UTC')}", styles["BodyText"]),
        Spacer(1, 8),
        Paragraph(f'Quality score: <font color="{score_color}"><b>{score} / 100 ({report["grade"]})</b></font>', styles["Heading2"]),
    ]

    s = report["summary"]
    story += [Paragraph("Summary", h2), _table([
        ["Metric", "Value"],
        ["Rows", f"{s['rows']:,}"],
        ["Columns", s["columns"]],
        ["Missing cells", f"{s['missing_cells']:,} ({s['missing_pct']}%)"],
        ["Duplicate rows", f"{s['duplicate_rows']:,} ({s['duplicate_pct']}%)"],
        ["Outlier values", f"{s['outlier_cells']:,}"],
        ["Whitespace issues", f"{s['whitespace_issues']:,}"],
    ], [70 * mm, 104 * mm])]

    d = report["dimensions"]
    story += [Paragraph("Quality dimensions", h2), _table([
        ["Dimension", "Score (%)"],
        ["Completeness (weight 40%)", d["completeness"]],
        ["Uniqueness (weight 25%)", d["uniqueness"]],
        ["Validity (weight 20%)", d["validity"]],
        ["Consistency (weight 15%)", d["consistency"]],
    ], [70 * mm, 104 * mm])]

    rows = [["Column", "Type", "Missing", "Unique", "Outliers"]]
    for c in report["columns"]:
        rows.append([
            Paragraph(escape(c["name"]), small), c["type"],
            f"{c['missing']} ({c['missing_pct']}%)", c["unique"], _fmt(c.get("outliers")),
        ])
    story += [Paragraph("Column profile", h2), _table(rows, [62 * mm, 24 * mm, 36 * mm, 26 * mm, 26 * mm])]

    story.append(Paragraph("Issues and recommendations", h2))
    if report["issues"]:
        rows = [["Severity", "Column", "Issue", "Suggested action"]]
        for i in report["issues"]:
            rows.append([
                i["severity"].upper(),
                Paragraph(escape(i["column"] or "(all rows)"), small),
                Paragraph(escape(i["message"]), small),
                Paragraph(escape(i["suggestion"]), small),
            ])
        story.append(_table(rows, [20 * mm, 32 * mm, 62 * mm, 60 * mm]))
    else:
        story.append(Paragraph("No issues found. This dataset looks clean.", styles["BodyText"]))

    doc.build(story)
    return buffer.getvalue()