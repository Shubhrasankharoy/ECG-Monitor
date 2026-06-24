"""
Builds a PDF report from the result dict produced by
generate_report_assets.py (metrics/health_indicators/wellness_scores/
warnings/classifications/analysis_text + figures list).

IMPORTANT: nothing here hardcodes metric names. Every section iterates
over whatever keys are present in the result dict, so new metrics added
to ecg_processor.py automatically show up in the PDF with no changes here.

stdin:  {"result": {...}, "outputPath": "generated/reports/report_xxx.pdf"}
stdout: {"path": "generated/reports/report_xxx.pdf"}
"""

import sys
import json
import os
import datetime

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    Image, PageBreak, ListFlowable, ListItem,
)
from reportlab.lib.enums import TA_LEFT, TA_CENTER


def humanize_key(key):
    """Turn camelCase / snake_case keys into readable labels.
    e.g. 'averageQTInterval' -> 'Average QT Interval'
         'sleep_debt_score'  -> 'Sleep Debt Score'
    """
    import re
    s = re.sub(r'(?<!^)(?=[A-Z])', ' ', key)       # camelCase -> spaced
    s = s.replace('_', ' ')
    s = ' '.join(w.capitalize() if not w.isupper() else w for w in s.split())
    return s.strip()


def build_styles():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="ReportTitle", fontSize=22, leading=26, spaceAfter=4,
        textColor=colors.HexColor("#1565C0"), alignment=TA_LEFT, fontName="Helvetica-Bold"
    ))
    styles.add(ParagraphStyle(
        name="Subtitle", fontSize=10, leading=14,
        textColor=colors.HexColor("#555555"), alignment=TA_LEFT
    ))
    styles.add(ParagraphStyle(
        name="SectionHeader", fontSize=14, leading=18, spaceBefore=14, spaceAfter=8,
        textColor=colors.HexColor("#0D47A1"), fontName="Helvetica-Bold"
    ))
    styles.add(ParagraphStyle(
        name="SubHeader", fontSize=11, leading=14, spaceBefore=8, spaceAfter=4,
        textColor=colors.HexColor("#333333"), fontName="Helvetica-Bold"
    ))
    styles.add(ParagraphStyle(
        name="BodySmall", fontSize=9.5, leading=13, textColor=colors.HexColor("#333333")
    ))
    styles.add(ParagraphStyle(
        name="WarningText", fontSize=9.5, leading=13, textColor=colors.HexColor("#B71C1C")
    ))
    styles.add(ParagraphStyle(
        name="FigureCaption", fontSize=9, leading=12, alignment=TA_CENTER,
        textColor=colors.HexColor("#666666"), spaceBefore=4, spaceAfter=14
    ))
    return styles


def metric_value_to_str(v):
    """Metrics are stored as {"value": ..., "unit": "..."} dicts. Render
    anything else (plain numbers/strings/dicts) gracefully too, since we
    must not assume a fixed shape — new metrics may not follow the
    {value, unit} convention exactly."""
    if isinstance(v, dict) and "value" in v:
        unit = v.get("unit", "")
        return f"{v['value']} {unit}".strip()
    if isinstance(v, (int, float)):
        return str(round(v, 2)) if isinstance(v, float) else str(v)
    return str(v)


def build_metrics_table(metrics_dict, styles):
    rows = [["Metric", "Value"]]
    for key, val in metrics_dict.items():
        rows.append([humanize_key(key), metric_value_to_str(val)])

    table = Table(rows, colWidths=[95 * mm, 75 * mm], hAlign="LEFT")
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1565C0")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9.5),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F2F6FC")]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CCCCCC")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return table


def build_health_indicators_table(indicators_dict, styles):
    rows = [["Indicator", "Score", "Status"]]
    for key, val in indicators_dict.items():
        if isinstance(val, dict):
            score = val.get("score", "")
            label = val.get("label", "")
            emoji = val.get("emoji", "")
            rows.append([humanize_key(key), str(score), f"{label} {emoji}".strip()])
        else:
            rows.append([humanize_key(key), "", str(val)])

    table = Table(rows, colWidths=[55 * mm, 30 * mm, 85 * mm], hAlign="LEFT")
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2E7D32")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9.5),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F1F8F1")]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CCCCCC")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return table


def build_classifications_section(classifications_list, styles):
    if not classifications_list:
        return [Paragraph("No arrhythmia events flagged in this analysis window.", styles["BodySmall"])]

    rows = [["Beat #", "RR (s)", "Classification"]]
    for item in classifications_list:
        if isinstance(item, dict):
            rows.append([str(item.get("beat", "")), str(item.get("rrSeconds", "")), str(item.get("label", ""))])
        else:
            rows.append([str(item), "", ""])

    table = Table(rows, colWidths=[30 * mm, 30 * mm, 110 * mm], hAlign="LEFT")
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#C62828")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#FDEDED")]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CCCCCC")),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return [table]


def build_analysis_text_section(analysis_text_dict, styles):
    flow = []
    for key, val in analysis_text_dict.items():
        flow.append(Paragraph(humanize_key(key), styles["SubHeader"]))

        if isinstance(val, list) and val:
            if isinstance(val[0], dict):
                # e.g. stressBreakdown: [{parameter, value, note, polarity}, ...]
                items = []
                for entry in val:
                    parts = [str(v) for k, v in entry.items() if k != "polarity"]
                    items.append(ListItem(Paragraph(" — ".join(parts), styles["BodySmall"])))
                flow.append(ListFlowable(items, bulletType="bullet", leftIndent=14))
            else:
                items = [ListItem(Paragraph(str(v), styles["BodySmall"])) for v in val]
                flow.append(ListFlowable(items, bulletType="bullet", leftIndent=14))
        elif isinstance(val, str) and val.strip():
            flow.append(Paragraph(val, styles["BodySmall"]))
        elif isinstance(val, (int, float)):
            flow.append(Paragraph(str(val), styles["BodySmall"]))

        flow.append(Spacer(1, 6))
    return flow


def build_pdf(result, output_path):
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    styles = build_styles()

    doc = SimpleDocTemplate(
        output_path, pagesize=A4,
        topMargin=18 * mm, bottomMargin=16 * mm,
        leftMargin=16 * mm, rightMargin=16 * mm,
    )

    story = []

    # ── Header ───────────────────────────────────────────
    story.append(Paragraph("ECG Analysis Report", styles["ReportTitle"]))
    ts = result.get("timestamp")
    if ts:
        dt = datetime.datetime.fromtimestamp(ts)
        ts_str = dt.strftime("%H:%M:%S  %d/%m/%Y")
    else:
        ts_str = "Unknown"
    sample_count = result.get("sampleCount", "N/A")
    story.append(Paragraph(f"Analysis Timestamp: {ts_str}  ·  Samples Used: {sample_count}", styles["Subtitle"]))
    story.append(Spacer(1, 12))

    # ── Warnings ─────────────────────────────────────────
    warnings = result.get("warnings", [])
    if warnings:
        story.append(Paragraph("Warnings", styles["SectionHeader"]))
        for w in warnings:
            story.append(Paragraph(f"⚠ {w}", styles["WarningText"]))
        story.append(Spacer(1, 8))

    # ── Metrics ──────────────────────────────────────────
    metrics = result.get("metrics", {})
    if metrics:
        story.append(Paragraph("Metrics", styles["SectionHeader"]))
        story.append(build_metrics_table(metrics, styles))
        story.append(Spacer(1, 10))

    # ── Health Indicators / Wellness ─────────────────────
    health_indicators = result.get("health_indicators", {})
    if health_indicators:
        story.append(Paragraph("Health & Wellness Indicators", styles["SectionHeader"]))
        story.append(build_health_indicators_table(health_indicators, styles))
        story.append(Spacer(1, 10))

    # ── Arrhythmia classifications ───────────────────────
    classifications = result.get("classifications", [])
    story.append(Paragraph("Arrhythmia Classifications", styles["SectionHeader"]))
    story.extend(build_classifications_section(classifications, styles))
    story.append(Spacer(1, 10))

    # ── Detailed analysis text ───────────────────────────
    analysis_text = result.get("analysis_text", {})
    if analysis_text:
        story.append(PageBreak())
        story.append(Paragraph("Detailed Analysis", styles["SectionHeader"]))
        story.extend(build_analysis_text_section(analysis_text, styles))

    # ── Figures ───────────────────────────────────────────
    figures = result.get("figures", [])
    if figures:
        story.append(PageBreak())
        story.append(Paragraph("Analysis Charts", styles["SectionHeader"]))
        for fig in figures:
            fig_path = fig.get("path")
            fig_name = fig.get("name", "Figure")
            if not fig_path or not os.path.exists(fig_path):
                continue
            try:
                img = Image(fig_path, width=178 * mm, height=178 * mm * 0.62, kind="proportional")
                story.append(img)
                story.append(Paragraph(fig_name, styles["FigureCaption"]))
            except Exception as e:
                story.append(Paragraph(f"(Could not embed figure '{fig_name}': {e})", styles["BodySmall"]))

    doc.build(story)
    return output_path


def main():
    raw_input = sys.stdin.read()
    payload = json.loads(raw_input)

    result = payload["result"]
    output_path = payload["outputPath"]

    path = build_pdf(result, output_path)
    sys.stdout.write(json.dumps({"path": path}))


if __name__ == "__main__":
    main()