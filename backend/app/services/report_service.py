"""Report generation service supporting formula-safe CSV exports and executive PDF reports."""

from __future__ import annotations

import csv
from datetime import date, datetime, timezone
import io
import re
from typing import Any

from fastapi import HTTPException, status
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    Image as RLImage,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.security import sanitize_csv_cell, sanitize_text
from app.models.report import ReportHistory
from app.models.user import User
from app.schemas.report import ReportGenerateRequest
from app.services.analytics_engine import compute_kpi_bundle
from app.services.campaign_service import list_campaigns
from app.services.channel_service import get_channels_overview


def _slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", value.lower()).strip("_")[:60] or "marketiq_report"


def _fmt_num(val: Any, prefix: str = "", suffix: str = "") -> str:
    if val is None:
        return "N/A"
    if isinstance(val, float):
        return f"{prefix}{val:,.2f}{suffix}"
    if isinstance(val, int):
        return f"{prefix}{val:,}{suffix}"
    return str(val)


def build_report_dataset(
    db: Session,
    report_type: str,
    start_date: date | None = None,
    end_date: date | None = None,
    channel_id: int | None = None,
    status_filter: str | None = None,
) -> tuple[str, list[str], list[dict[str, Any]], dict[str, Any]]:
    """Query PostgreSQL and return (title, columns, rows, summary)."""
    if report_type == "channel_performance":
        title = "Channel Performance Report"
        channels = get_channels_overview(db, start_date, end_date)["channels"]
        if channel_id:
            channels = [c for c in channels if c["id"] == channel_id]
        columns = [
            "Channel",
            "Category",
            "Campaigns",
            "Spend ($)",
            "Revenue ($)",
            "Impressions",
            "Clicks",
            "Conversions",
            "CTR (%)",
            "CPC ($)",
            "CPA ($)",
            "ROAS (x)",
            "ROI (%)",
        ]
        rows = [
            {
                "Channel": c["name"],
                "Category": c["category"].title(),
                "Campaigns": c["campaigns_count"],
                "Spend ($)": c["spend"],
                "Revenue ($)": c["revenue"],
                "Impressions": c["impressions"],
                "Clicks": c["clicks"],
                "Conversions": c["conversions"],
                "CTR (%)": c["ctr"],
                "CPC ($)": c["cpc"],
                "CPA ($)": c["cpa"],
                "ROAS (x)": c["roas"],
                "ROI (%)": c["roi"],
            }
            for c in channels
        ]
        totals = compute_kpi_bundle(
            impressions=sum(c["impressions"] for c in channels),
            clicks=sum(c["clicks"] for c in channels),
            conversions=sum(c["conversions"] for c in channels),
            spend=sum(c["spend"] for c in channels),
            revenue=sum(c["revenue"] for c in channels),
            budget=sum(c["budget"] for c in channels),
        )
        return title, columns, rows, totals

    # campaign_performance, roi_summary, date_range_executive
    campaigns = list_campaigns(
        db,
        channel_id=channel_id,
        status_filter=status_filter,
        start_date=start_date,
        end_date=end_date,
        sort_by="revenue",
        sort_dir="desc",
        page=1,
        page_size=200,
    )["items"]

    if report_type == "roi_summary":
        title = "ROI & ROAS Executive Summary"
        columns = [
            "Campaign Code",
            "Campaign Name",
            "Channel",
            "Budget ($)",
            "Spend ($)",
            "Revenue ($)",
            "Profit ($)",
            "Target ROAS (x)",
            "Actual ROAS (x)",
            "ROI (%)",
            "Utilisation (%)",
            "Tier",
        ]
        rows = [
            {
                "Campaign Code": c["code"],
                "Campaign Name": c["name"],
                "Channel": c["channel_name"],
                "Budget ($)": c["budget"],
                "Spend ($)": c["metrics"]["spend"],
                "Revenue ($)": c["metrics"]["revenue"],
                "Profit ($)": c["metrics"]["profit"],
                "Target ROAS (x)": c["target_roas"],
                "Actual ROAS (x)": c["metrics"]["roas"],
                "ROI (%)": c["metrics"]["roi"],
                "Utilisation (%)": c["metrics"]["budget_utilization"],
                "Tier": c["performance_tier"].replace("_", " ").title(),
            }
            for c in campaigns
        ]
    else:
        title = (
            "Date-Range Executive Marketing Report"
            if report_type == "date_range_executive"
            else "Campaign Performance Report"
        )
        columns = [
            "Code",
            "Campaign Name",
            "Channel",
            "Status",
            "Budget ($)",
            "Spend ($)",
            "Revenue ($)",
            "Impressions",
            "Clicks",
            "Conversions",
            "CTR (%)",
            "CPC ($)",
            "CPA ($)",
            "CVR (%)",
            "ROAS (x)",
        ]
        rows = [
            {
                "Code": c["code"],
                "Campaign Name": c["name"],
                "Channel": c["channel_name"],
                "Status": c["status"].title(),
                "Budget ($)": c["budget"],
                "Spend ($)": c["metrics"]["spend"],
                "Revenue ($)": c["metrics"]["revenue"],
                "Impressions": c["metrics"]["impressions"],
                "Clicks": c["metrics"]["clicks"],
                "Conversions": c["metrics"]["conversions"],
                "CTR (%)": c["metrics"]["ctr"],
                "CPC ($)": c["metrics"]["cpc"],
                "CPA ($)": c["metrics"]["cpa"],
                "CVR (%)": c["metrics"]["conversion_rate"],
                "ROAS (x)": c["metrics"]["roas"],
            }
            for c in campaigns
        ]

    totals = compute_kpi_bundle(
        impressions=sum(c["metrics"]["impressions"] for c in campaigns),
        clicks=sum(c["metrics"]["clicks"] for c in campaigns),
        conversions=sum(c["metrics"]["conversions"] for c in campaigns),
        spend=sum(c["metrics"]["spend"] for c in campaigns),
        revenue=sum(c["metrics"]["revenue"] for c in campaigns),
        budget=sum(c["budget"] for c in campaigns),
    )
    return title, columns, rows, totals


def render_csv_bytes(columns: list[str], rows: list[dict[str, Any]]) -> bytes:
    """Render formula-injection-safe UTF-8 CSV bytes."""
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([sanitize_csv_cell(col) for col in columns])
    for row in rows:
        writer.writerow([sanitize_csv_cell("" if row.get(col) is None else row.get(col)) for col in columns])
    return buf.getvalue().encode("utf-8-sig")


def _build_pdf_chart_buffer(rows: list[dict[str, Any]], report_type: str) -> io.BytesIO | None:
    """Render a crisp Spend vs Revenue bar chart for embedding inside the PDF."""
    if not rows:
        return None
    label_key = "Channel" if report_type == "channel_performance" else "Campaign Name"
    spend_key = "Spend ($)"
    rev_key = "Revenue ($)"
    top = rows[:8]

    labels = [str(r.get(label_key, ""))[:22] for r in top]
    spends = [float(r.get(spend_key) or 0.0) for r in top]
    revs = [float(r.get(rev_key) or 0.0) for r in top]

    fig, ax = plt.subplots(figsize=(9.2, 2.7), dpi=160)
    x = list(range(len(labels)))
    width = 0.36
    ax.bar([i - width / 2 for i in x], spends, width, label="Ad Spend", color="#2563EB", edgecolor="none")
    ax.bar([i + width / 2 for i in x], revs, width, label="Revenue", color="#7C3AED", edgecolor="none")
    ax.set_xticks(x)
    ax.set_xticklabels(labels, fontsize=7.5, rotation=14, ha="right", color="#334155")
    ax.yaxis.set_major_formatter(lambda v, _: f"${v / 1000:.0f}k" if v >= 1000 else f"${v:.0f}")
    ax.tick_params(axis="y", labelsize=7.5, colors="#475569")
    ax.grid(axis="y", linestyle="--", linewidth=0.5, color="#CBD5E1", alpha=0.8)
    ax.set_axisbelow(True)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["left"].set_color("#CBD5E1")
    ax.spines["bottom"].set_color("#CBD5E1")
    ax.set_title("Spend vs. Revenue Breakdown (Top Entries)", fontsize=9.5, fontweight="bold", color="#0F172A", pad=8)
    ax.legend(frameon=False, fontsize=8, loc="upper right")
    fig.tight_layout()

    img_buf = io.BytesIO()
    fig.savefig(img_buf, format="png", facecolor="white")
    plt.close(fig)
    img_buf.seek(0)
    return img_buf


def render_pdf_bytes(
    title: str,
    report_type: str,
    columns: list[str],
    rows: list[dict[str, Any]],
    summary: dict[str, Any],
    start_date: date | None,
    end_date: date | None,
) -> bytes:
    """Render a polished landscape A4 executive PDF report using ReportLab."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        leftMargin=0.45 * inch,
        rightMargin=0.45 * inch,
        topMargin=0.45 * inch,
        bottomMargin=0.45 * inch,
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "MarketIQTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=19,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=4,
    )
    sub_style = ParagraphStyle(
        "MarketIQSub",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        textColor=colors.HexColor("#475569"),
        spaceAfter=10,
    )
    disclaimer_style = ParagraphStyle(
        "MarketIQDisclaimer",
        parent=styles["Normal"],
        fontName="Helvetica-Oblique",
        fontSize=7.5,
        textColor=colors.HexColor("#64748B"),
        spaceBefore=10,
    )

    date_label = (
        f"{start_date.isoformat()} to {end_date.isoformat()}"
        if start_date and end_date
        else "All available dates"
    )
    generated_ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    story: list[Any] = [
        Paragraph(f"MarketIQ  |  {title}", title_style),
        Paragraph(f"Date range: {date_label}   •   Generated: {generated_ts}   •   Rows: {len(rows)}", sub_style),
    ]

    # Executive KPI strip
    kpi_headers = ["Total Spend", "Total Revenue", "Conversions", "Avg CTR", "Avg CPA", "ROAS", "ROI"]
    kpi_vals = [
        _fmt_num(summary.get("spend"), prefix="$"),
        _fmt_num(summary.get("revenue"), prefix="$"),
        _fmt_num(summary.get("conversions")),
        _fmt_num(summary.get("ctr"), suffix="%"),
        _fmt_num(summary.get("cpa"), prefix="$"),
        _fmt_num(summary.get("roas"), suffix="x"),
        _fmt_num(summary.get("roi"), suffix="%"),
    ]
    kpi_table = Table([kpi_headers, kpi_vals], colWidths=[1.42 * inch] * 7)
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#CBD5E1")),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 7.5),
                ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#EEF2FF")),
                ("TEXTCOLOR", (0, 1), (-1, 1), colors.HexColor("#1E3A8A")),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 1), (-1, 1), 10.5),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#C7D2FE")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ]
        )
    )
    story.append(kpi_table)
    story.append(Spacer(1, 12))

    # Chart
    chart_buf = _build_pdf_chart_buffer(rows, report_type)
    if chart_buf is not None:
        story.append(RLImage(chart_buf, width=9.4 * inch, height=2.65 * inch))
        story.append(Spacer(1, 10))

    # Detail data table (limit columns cleanly so landscape A4 stays crisp)
    display_cols = columns[:10]
    table_data = [display_cols]
    for r in rows[:40]:
        table_data.append(
            [
                _fmt_num(r.get(col)) if not isinstance(r.get(col), str) else str(r.get(col))[:28]
                for col in display_cols
            ]
        )

    avail_width = 10.7 * inch
    col_w = [avail_width / len(display_cols)] * len(display_cols)
    if len(display_cols) >= 2 and "Name" in display_cols[1]:
        col_w[1] = 1.9 * inch
        rem = (avail_width - 1.9 * inch) / (len(display_cols) - 1)
        col_w = [rem if i != 1 else 1.9 * inch for i in range(len(display_cols))]

    data_table = Table(table_data, colWidths=col_w, repeatRows=1)
    data_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E293B")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 7),
                ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 1), (-1, -1), 6.8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("TEXTCOLOR", (0, 1), (-1, -1), colors.HexColor("#1E293B")),
                ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#E2E8F0")),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("ALIGN", (0, 0), (-1, -1), "LEFT"),
            ]
        )
    )
    story.append(data_table)
    story.append(
        Paragraph(
            "Note: Figures are generated from synthetic demonstration records stored in PostgreSQL for MarketIQ portfolio analysis.",
            disclaimer_style,
        )
    )

    doc.build(story)
    return buffer.getvalue()


def generate_report_and_record(
    db: Session,
    payload: ReportGenerateRequest,
    user: User | None,
) -> tuple[bytes, str, str, ReportHistory]:
    """Generate CSV or PDF bytes and persist ReportHistory metadata in PostgreSQL."""
    default_title, columns, rows, summary = build_report_dataset(
        db=db,
        report_type=payload.report_type,
        start_date=payload.start_date,
        end_date=payload.end_date,
        channel_id=payload.channel_id,
        status_filter=payload.status,
    )
    final_title = sanitize_text(payload.title, 200) if payload.title else default_title
    ext = payload.report_format
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    file_name = f"marketiq_{_slugify(final_title)}_{stamp}.{ext}"

    if ext == "csv":
        content = render_csv_bytes(columns, rows)
        media_type = "text/csv; charset=utf-8"
    else:
        content = render_pdf_bytes(
            title=final_title,
            report_type=payload.report_type,
            columns=columns,
            rows=rows,
            summary=summary,
            start_date=payload.start_date,
            end_date=payload.end_date,
        )
        media_type = "application/pdf"

    record = ReportHistory(
        title=final_title,
        report_type=payload.report_type,
        report_format=ext,
        file_name=file_name,
        start_date=payload.start_date,
        end_date=payload.end_date,
        filters={"channel_id": payload.channel_id, "status": payload.status},
        summary_snapshot={
            "spend": summary.get("spend"),
            "revenue": summary.get("revenue"),
            "roas": summary.get("roas"),
            "roi": summary.get("roi"),
            "conversions": summary.get("conversions"),
        },
        row_count=len(rows),
        generated_by_id=user.id if user else None,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return content, media_type, file_name, record


def list_report_history(db: Session, limit: int = 30) -> list[dict]:
    rows = db.execute(
        select(ReportHistory)
        .options(joinedload(ReportHistory.generator))
        .order_by(ReportHistory.created_at.desc())
        .limit(limit)
    ).scalars().all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "report_type": r.report_type,
            "report_format": r.report_format,
            "file_name": r.file_name,
            "start_date": r.start_date,
            "end_date": r.end_date,
            "filters": r.filters or {},
            "summary_snapshot": r.summary_snapshot or {},
            "row_count": r.row_count,
            "generated_by_name": r.generator.full_name if r.generator else "System",
            "created_at": r.created_at,
        }
        for r in rows
    ]


def regenerate_report_by_id(db: Session, report_id: int) -> tuple[bytes, str, str]:
    record = db.get(ReportHistory, report_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report record not found.")

    filters = record.filters or {}
    _, columns, rows, summary = build_report_dataset(
        db=db,
        report_type=record.report_type,
        start_date=record.start_date,
        end_date=record.end_date,
        channel_id=filters.get("channel_id"),
        status_filter=filters.get("status"),
    )
    if record.report_format == "csv":
        return render_csv_bytes(columns, rows), "text/csv; charset=utf-8", record.file_name
    return (
        render_pdf_bytes(
            title=record.title,
            report_type=record.report_type,
            columns=columns,
            rows=rows,
            summary=summary,
            start_date=record.start_date,
            end_date=record.end_date,
        ),
        "application/pdf",
        record.file_name,
    )
