import io
import re
import uuid
from pathlib import Path

import pandas as pd
from fastapi import HTTPException, UploadFile, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.dataset import Dataset, QualityReport
from app.services.analysis_service import analyze

ALLOWED_EXTENSIONS = {".csv", ".xlsx"}
MAX_ROWS = 500_000
MAX_COLUMNS = 200


def safe_filename(name: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]+", "_", name).strip("_") or "dataset"


def _user_dir(user_id: int) -> Path:
    folder = Path(settings.STORAGE_DIR).resolve() / str(user_id)
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def dataset_path(ds: Dataset) -> Path:
    return _user_dir(ds.user_id) / ds.stored_filename


def read_upload(upload: UploadFile) -> pd.DataFrame:
    ext = Path(upload.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only .csv and .xlsx files are supported.")

    limit = settings.MAX_UPLOAD_MB * 1024 * 1024
    raw = upload.file.read(limit + 1)
    if len(raw) > limit:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, f"File is too large. Maximum size is {settings.MAX_UPLOAD_MB} MB.")
    if not raw:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The uploaded file is empty.")

    try:
        if ext == ".csv":
            df = pd.read_csv(io.BytesIO(raw), sep=None, engine="python", encoding="utf-8-sig", encoding_errors="replace")
        else:
            df = pd.read_excel(io.BytesIO(raw), engine="openpyxl")
    except Exception:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Could not read this file. Make sure it is a valid CSV or Excel file.") from None

    if df.shape[1] == 0 or len(df) == 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The file has no data rows.")
    if len(df) > MAX_ROWS or df.shape[1] > MAX_COLUMNS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"File too large to process (max {MAX_ROWS:,} rows and {MAX_COLUMNS} columns).")
    df.columns = [str(c).strip() for c in df.columns]
    return df


def load_dataframe(ds: Dataset) -> pd.DataFrame:
    path = dataset_path(ds)
    if not path.exists():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "The data file for this dataset is missing on the server.")
    return pd.read_csv(path, low_memory=False)


def create_dataset_record(
    db: Session, user_id: int, name: str, original_filename: str,
    df: pd.DataFrame, source: str = "upload", parent_id: int | None = None,
) -> Dataset:
    stored = f"{uuid.uuid4().hex}.csv"
    path = _user_dir(user_id) / stored
    df.to_csv(path, index=False)
    report = analyze(df)
    try:
        ds = Dataset(
            user_id=user_id,
            name=name[:150],
            original_filename=original_filename[:255],
            stored_filename=stored,
            file_type=Path(original_filename).suffix.lstrip(".").lower() or "csv",
            source=source,
            row_count=len(df),
            column_count=df.shape[1],
            size_bytes=path.stat().st_size,
            quality_score=report["score"],
            parent_id=parent_id,
        )
        db.add(ds)
        db.flush()
        db.add(QualityReport(dataset_id=ds.id, score=report["score"], report=report))
        db.commit()
    except Exception:
        db.rollback()
        path.unlink(missing_ok=True)
        raise
    db.refresh(ds)
    return ds


def get_owned_dataset(db: Session, user_id: int, dataset_id: int) -> Dataset:
    ds = db.scalar(select(Dataset).where(Dataset.id == dataset_id, Dataset.user_id == user_id))
    if ds is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dataset not found.")
    return ds


def get_latest_report(db: Session, ds: Dataset) -> QualityReport | None:
    return db.scalar(
        select(QualityReport)
        .where(QualityReport.dataset_id == ds.id)
        .order_by(QualityReport.created_at.desc(), QualityReport.id.desc())
        .limit(1)
    )


def run_and_store_analysis(db: Session, ds: Dataset, df: pd.DataFrame | None = None) -> QualityReport:
    if df is None:
        df = load_dataframe(ds)
    report = analyze(df)
    row = QualityReport(dataset_id=ds.id, score=report["score"], report=report)
    ds.quality_score = report["score"]
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def delete_dataset(db: Session, ds: Dataset) -> None:
    path = dataset_path(ds)
    db.delete(ds)
    db.commit()
    path.unlink(missing_ok=True)

def overwrite_dataset(db: Session, ds: Dataset, df: pd.DataFrame, name: str | None = None) -> Dataset:
    path = dataset_path(ds)
    df.to_csv(path, index=False)
    report = analyze(df)
    if name:
        ds.name = name[:150]
    ds.row_count = len(df)
    ds.column_count = df.shape[1]
    ds.size_bytes = path.stat().st_size
    ds.quality_score = report["score"]
    db.execute(delete(QualityReport).where(QualityReport.dataset_id == ds.id))
    db.add(QualityReport(dataset_id=ds.id, score=report["score"], report=report))
    db.commit()
    db.refresh(ds)
    return ds

