"""Reports preview, CSV/PDF export, and history endpoints."""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.report import ReportHistory
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.report import (
    ReportGenerateRequest,
    ReportHistoryItem,
    ReportPreviewResponse,
    ReportType,
)
from app.services.report_service import (
    build_report_dataset,
    generate_report_and_record,
    list_report_history,
    regenerate_report_by_id,
)

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/preview", response_model=ReportPreviewResponse)
def preview_report(
    report_type: ReportType = Query(default="campaign_performance"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    channel_id: int | None = Query(default=None, gt=0),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    title, columns, rows, summary = build_report_dataset(
        db=db,
        report_type=report_type,
        start_date=start_date,
        end_date=end_date,
        channel_id=channel_id,
        status_filter=status_filter,
    )
    return {
        "title": title,
        "report_type": report_type,
        "columns": columns,
        "rows": rows[:50],
        "summary": summary,
        "row_count": len(rows),
    }


@router.post("/export")
def export_report(
    payload: ReportGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    content, media_type, file_name, record = generate_report_and_record(db, payload, current_user)
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{file_name}"',
            "X-Report-Id": str(record.id),
            "Access-Control-Expose-Headers": "Content-Disposition, X-Report-Id",
        },
    )


@router.get("/history", response_model=list[ReportHistoryItem])
def report_history(
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[dict]:
    return list_report_history(db, limit=limit)


@router.get("/history/{report_id}/download")
def download_history_report(
    report_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> Response:
    content, media_type, file_name = regenerate_report_by_id(db, report_id)
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{file_name}"',
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )


@router.delete("/history/{report_id}", response_model=MessageResponse)
def delete_history_report(
    report_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> MessageResponse:
    record = db.get(ReportHistory, report_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report record not found.")
    db.delete(record)
    db.commit()
    return MessageResponse(message="Report history entry deleted.")
