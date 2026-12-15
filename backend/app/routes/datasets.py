import json

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, verify_csrf
from app.database import get_db
from app.models.dataset import Dataset
from app.models.user import User
from app.schemas.dataset import CleanRequest, DatasetOut
from app.services.analysis_service import analyze
from app.services.cleaning_service import StepError, apply_steps
from app.services.dataset_service import (
    create_dataset_record,
    dataset_path,
    delete_dataset,
    get_latest_report,
    get_owned_dataset,
    load_dataframe,
    read_upload,
    run_and_store_analysis,
    safe_filename,
)

router = APIRouter()


def _out(ds: Dataset) -> dict:
    return DatasetOut.model_validate(ds).model_dump(mode="json")


def _quality_payload(ds: Dataset, row) -> dict:
    return {"dataset": _out(ds), "report": row.report, "analyzed_at": row.created_at.isoformat()}


@router.get("", response_model=list[DatasetOut])
def list_datasets(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return db.scalars(
        select(Dataset).where(Dataset.user_id == user.id).order_by(Dataset.created_at.desc(), Dataset.id.desc())
    ).all()


@router.post("/upload", response_model=DatasetOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def upload_dataset(
    file: UploadFile = File(...),
    name: str | None = Form(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    df = read_upload(file)
    display_name = (name or "").strip() or (file.filename or "dataset").rsplit(".", 1)[0]
    return create_dataset_record(db, user.id, display_name, file.filename or "dataset.csv", df, source="upload")


@router.get("/{dataset_id}", response_model=DatasetOut)
def get_dataset(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return get_owned_dataset(db, user.id, dataset_id)


@router.get("/{dataset_id}/preview")
def preview_dataset(dataset_id: int, rows: int = 50, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds = get_owned_dataset(db, user.id, dataset_id)
    df = load_dataframe(ds)
    head = df.head(max(1, min(rows, 200)))
    return {
        "columns": [str(c) for c in df.columns],
        "rows": json.loads(head.to_json(orient="records")),
        "total_rows": len(df),
    }


@router.get("/{dataset_id}/download")
def download_dataset(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds = get_owned_dataset(db, user.id, dataset_id)
    path = dataset_path(ds)
    if not path.exists():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "The data file is missing on the server.")
    return FileResponse(path, media_type="text/csv", filename=f"{safe_filename(ds.name)}.csv")


@router.delete("/{dataset_id}", dependencies=[Depends(verify_csrf)])
def remove_dataset(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds = get_owned_dataset(db, user.id, dataset_id)
    delete_dataset(db, ds)
    return {"message": "Dataset deleted."}


@router.get("/{dataset_id}/quality")
def get_quality(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds = get_owned_dataset(db, user.id, dataset_id)
    row = get_latest_report(db, ds) or run_and_store_analysis(db, ds)
    return _quality_payload(ds, row)


@router.post("/{dataset_id}/quality/analyze", dependencies=[Depends(verify_csrf)])
def reanalyze(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds = get_owned_dataset(db, user.id, dataset_id)
    row = run_and_store_analysis(db, ds)
    return _quality_payload(ds, row)


@router.post("/{dataset_id}/clean", dependencies=[Depends(verify_csrf)])
def clean_dataset(
    dataset_id: int,
    payload: CleanRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    ds = get_owned_dataset(db, user.id, dataset_id)
    df = load_dataframe(ds)
    try:
        cleaned, logs = apply_steps(df, [s.model_dump() for s in payload.steps])
    except StepError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from None

    result = {
        "rows_before": len(df),
        "rows_after": len(cleaned),
        "columns_before": df.shape[1],
        "columns_after": cleaned.shape[1],
        "logs": logs,
    }

    if payload.dry_run:
        result.update(score_before=analyze(df)["score"], score_after=analyze(cleaned)["score"], dataset=None)
        return result
    if cleaned.equals(df):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "These steps did not change your data, so no new dataset was saved.",
        )

    name = (payload.output_name or "").strip() or f"{ds.name} (cleaned)"
    new_ds = create_dataset_record(db, user.id, name, f"{name}.csv", cleaned, source="cleaned", parent_id=ds.id)
    result.update(score_before=ds.quality_score, score_after=new_ds.quality_score, dataset=_out(new_ds))
    return result