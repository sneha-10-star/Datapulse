from fastapi import APIRouter, Depends
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.services.dataset_service import (
    get_latest_report,
    get_owned_dataset,
    run_and_store_analysis,
    safe_filename,
)
from app.services.report_service import build_csv, build_pdf

router = APIRouter()


def _load(db: Session, user: User, dataset_id: int):
    ds = get_owned_dataset(db, user.id, dataset_id)
    row = get_latest_report(db, ds) or run_and_store_analysis(db, ds)
    return ds, row


@router.get("/{dataset_id}/pdf")
def report_pdf(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds, row = _load(db, user, dataset_id)
    content = build_pdf(ds.name, row.report, row.created_at)
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{safe_filename(ds.name)}-quality-report.pdf"'},
    )


@router.get("/{dataset_id}/csv")
def report_csv(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds, row = _load(db, user, dataset_id)
    content = build_csv(ds.name, row.report, row.created_at)
    return Response(
        content=content.encode("utf-8"),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{safe_filename(ds.name)}-quality-report.csv"'},
    )