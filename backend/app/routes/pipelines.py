from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, verify_csrf
from app.database import get_db
from app.models.dataset import Dataset
from app.models.pipeline import Pipeline, PipelineRun
from app.models.user import User
from app.schemas.pipeline import PipelineIn, PipelineOut, PipelineRunIn, PipelineRunOut
from app.services.cleaning_service import StepError, apply_steps, validate_step_types
from app.services.dataset_service import (
    create_dataset_record,
    get_owned_dataset,
    load_dataframe,
    overwrite_dataset,
)

router = APIRouter()


def _get_owned(db: Session, user: User, pipeline_id: int) -> Pipeline:
    pipeline = db.scalar(select(Pipeline).where(Pipeline.id == pipeline_id, Pipeline.user_id == user.id))
    if pipeline is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pipeline not found.")
    return pipeline


def _out(db: Session, pipeline: Pipeline) -> PipelineOut:
    out = PipelineOut.model_validate(pipeline)
    if pipeline.dataset_id:
        out.dataset_name = db.scalar(select(Dataset.name).where(Dataset.id == pipeline.dataset_id))
    return out


def _validated_steps(payload: PipelineIn) -> list[dict]:
    steps = [s.model_dump() for s in payload.steps]
    try:
        validate_step_types(steps)
    except StepError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from None
    return steps


@router.get("", response_model=list[PipelineOut])
def list_pipelines(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    pipelines = db.scalars(
        select(Pipeline).where(Pipeline.user_id == user.id).order_by(Pipeline.created_at.desc())
    ).all()
    return [_out(db, p) for p in pipelines]


@router.post("", response_model=PipelineOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def create_pipeline(payload: PipelineIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if payload.dataset_id is not None:
        get_owned_dataset(db, user.id, payload.dataset_id)
    pipeline = Pipeline(
        user_id=user.id,
        dataset_id=payload.dataset_id,
        name=payload.name.strip(),
        description=(payload.description or "").strip() or None,
        steps=_validated_steps(payload),
    )
    db.add(pipeline)
    db.commit()
    db.refresh(pipeline)
    return _out(db, pipeline)


@router.put("/{pipeline_id}", response_model=PipelineOut, dependencies=[Depends(verify_csrf)])
def update_pipeline(pipeline_id: int, payload: PipelineIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    pipeline = _get_owned(db, user, pipeline_id)
    if payload.dataset_id is not None:
        get_owned_dataset(db, user.id, payload.dataset_id)
    pipeline.name = payload.name.strip()
    pipeline.description = (payload.description or "").strip() or None
    pipeline.dataset_id = payload.dataset_id
    pipeline.steps = _validated_steps(payload)
    db.commit()
    db.refresh(pipeline)
    return _out(db, pipeline)


@router.delete("/{pipeline_id}", dependencies=[Depends(verify_csrf)])
def delete_pipeline(pipeline_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    pipeline = _get_owned(db, user, pipeline_id)
    db.delete(pipeline)
    db.commit()
    return {"message": "Pipeline deleted."}


@router.post("/{pipeline_id}/run", response_model=PipelineRunOut, dependencies=[Depends(verify_csrf)])
def run_pipeline(
    pipeline_id: int,
    payload: PipelineRunIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    pipeline = _get_owned(db, user, pipeline_id)
    dataset = get_owned_dataset(db, user.id, payload.dataset_id)

    # Output of the last run of THIS pipeline on THIS dataset (so outputs don't pile up)
    previous = db.scalar(
        select(Dataset)
        .join(PipelineRun, PipelineRun.output_dataset_id == Dataset.id)
        .where(
            PipelineRun.pipeline_id == pipeline.id,
            PipelineRun.source_dataset_id == dataset.id,
            Dataset.user_id == user.id,
        )
        .order_by(PipelineRun.started_at.desc(), PipelineRun.id.desc())
        .limit(1)
    )
    previous_id = previous.id if previous and previous.id != dataset.id else None

    run = PipelineRun(
        pipeline_id=pipeline.id,
        source_dataset_id=dataset.id,
        status="running",
        started_at=datetime.now(timezone.utc),
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    run_id = run.id

    try:
        df = load_dataframe(dataset)
        cleaned, logs = apply_steps(df, pipeline.steps)
        out_name = f"{pipeline.name} - {dataset.name}"
        if previous_id:
            output = overwrite_dataset(db, db.get(Dataset, previous_id), cleaned, out_name)
        else:
            output = create_dataset_record(
                db, user.id, out_name, f"{out_name}.csv", cleaned, source="pipeline", parent_id=dataset.id
            )
        outcome = dict(status="success", logs=logs, rows_before=len(df), rows_after=len(cleaned),
                       output_dataset_id=output.id, error=None)
    except StepError as exc:
        db.rollback()
        outcome = dict(status="failed", error=str(exc))
    except Exception:
        db.rollback()
        outcome = dict(status="failed", error="Unexpected error while running the pipeline.")

    run = db.get(PipelineRun, run_id)
    pipeline = db.get(Pipeline, pipeline_id)
    for key, value in outcome.items():
        setattr(run, key, value)
    run.finished_at = datetime.now(timezone.utc)
    pipeline.last_status = run.status
    db.commit()
    db.refresh(run)
    return run


@router.get("/{pipeline_id}/runs", response_model=list[PipelineRunOut])
def list_runs(pipeline_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    pipeline = _get_owned(db, user, pipeline_id)
    return db.scalars(
        select(PipelineRun).where(PipelineRun.pipeline_id == pipeline.id)
        .order_by(PipelineRun.started_at.desc(), PipelineRun.id.desc()).limit(20)
    ).all()