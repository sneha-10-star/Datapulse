from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.dataset import Dataset
from app.models.pipeline import Pipeline, PipelineRun
from app.models.user import User
from app.schemas.dataset import DatasetOut

router = APIRouter()


@router.get("/summary")
def summary(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    uid = user.id
    total, avg_score, total_rows = db.execute(
        select(func.count(Dataset.id), func.avg(Dataset.quality_score), func.coalesce(func.sum(Dataset.row_count), 0))
        .where(Dataset.user_id == uid)
    ).one()
    pipelines = db.scalar(select(func.count(Pipeline.id)).where(Pipeline.user_id == uid)) or 0

    run_counts = dict(db.execute(
        select(PipelineRun.status, func.count(PipelineRun.id))
        .join(Pipeline, Pipeline.id == PipelineRun.pipeline_id)
        .where(Pipeline.user_id == uid)
        .group_by(PipelineRun.status)
    ).all())

    recent = db.scalars(
        select(Dataset).where(Dataset.user_id == uid).order_by(Dataset.created_at.desc(), Dataset.id.desc()).limit(8)
    ).all()

    recent_runs = db.execute(
        select(PipelineRun, Pipeline.name)
        .join(Pipeline, Pipeline.id == PipelineRun.pipeline_id)
        .where(Pipeline.user_id == uid)
        .order_by(PipelineRun.started_at.desc(), PipelineRun.id.desc())
        .limit(5)
    ).all()

    return {
        "total_datasets": total,
        "avg_quality_score": round(float(avg_score), 1) if avg_score is not None else None,
        "total_rows": int(total_rows),
        "total_pipelines": pipelines,
        "runs_success": run_counts.get("success", 0),
        "runs_failed": run_counts.get("failed", 0),
        "recent_datasets": [DatasetOut.model_validate(d).model_dump(mode="json") for d in recent],
        "recent_runs": [
            {
                "id": r.id,
                "pipeline_name": name,
                "status": r.status,
                "rows_before": r.rows_before,
                "rows_after": r.rows_after,
                "started_at": r.started_at.isoformat(),
            }
            for r, name in recent_runs
        ],
    }