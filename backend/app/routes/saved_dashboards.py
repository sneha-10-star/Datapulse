import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, verify_csrf
from app.database import get_db
from app.models.dashboard import SavedDashboard
from app.models.dataset import Dataset
from app.models.user import User
from app.schemas.chart import DashboardIn, DashboardSummary
from app.services.chart_service import ChartError, build_chart
from app.services.dataset_service import get_owned_dataset, load_dataframe

router = APIRouter()


def _get_owned(db: Session, user: User, dashboard_id: int) -> SavedDashboard:
    dash = db.scalar(
        select(SavedDashboard).where(SavedDashboard.id == dashboard_id, SavedDashboard.user_id == user.id)
    )
    if dash is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dashboard not found.")
    return dash


def _summary(db: Session, dash: SavedDashboard) -> DashboardSummary:
    return DashboardSummary(
        id=dash.id,
        name=dash.name,
        dataset_id=dash.dataset_id,
        dataset_name=db.scalar(select(Dataset.name).where(Dataset.id == dash.dataset_id)),
        chart_count=len(dash.charts or []),
        updated_at=dash.updated_at,
    )


def _specs(payload: DashboardIn) -> list[dict]:
    specs = []
    for chart in payload.charts:
        spec = chart.model_dump()
        spec["id"] = spec["id"] or uuid.uuid4().hex[:8]
        specs.append(spec)
    return specs


@router.get("", response_model=list[DashboardSummary])
def list_dashboards(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.scalars(
        select(SavedDashboard).where(SavedDashboard.user_id == user.id).order_by(SavedDashboard.updated_at.desc())
    ).all()
    return [_summary(db, d) for d in rows]


@router.post("", response_model=DashboardSummary, status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def create_dashboard(payload: DashboardIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_dataset(db, user.id, payload.dataset_id)
    dash = SavedDashboard(
        user_id=user.id,
        dataset_id=payload.dataset_id,
        name=payload.name.strip(),
        charts=_specs(payload),
    )
    db.add(dash)
    db.commit()
    db.refresh(dash)
    return _summary(db, dash)


@router.get("/{dashboard_id}")
def get_dashboard(dashboard_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    dash = _get_owned(db, user, dashboard_id)
    ds = get_owned_dataset(db, user.id, dash.dataset_id)
    df = load_dataframe(ds)

    charts = []
    for spec in dash.charts or []:
        try:
            charts.append({**spec, **build_chart(df, spec)})
        except ChartError as exc:
            charts.append({**spec, "data": [], "error": str(exc)})
        except Exception:
            charts.append({**spec, "data": [], "error": "This chart could not be rebuilt."})

    return {
        "id": dash.id,
        "name": dash.name,
        "dataset_id": dash.dataset_id,
        "dataset_name": ds.name,
        "charts": charts,
    }


@router.put("/{dashboard_id}", response_model=DashboardSummary, dependencies=[Depends(verify_csrf)])
def update_dashboard(
    dashboard_id: int,
    payload: DashboardIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    dash = _get_owned(db, user, dashboard_id)
    get_owned_dataset(db, user.id, payload.dataset_id)
    dash.name = payload.name.strip()
    dash.dataset_id = payload.dataset_id
    dash.charts = _specs(payload)
    db.commit()
    db.refresh(dash)
    return _summary(db, dash)


@router.delete("/{dashboard_id}", dependencies=[Depends(verify_csrf)])
def delete_dashboard(dashboard_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    dash = _get_owned(db, user, dashboard_id)
    db.delete(dash)
    db.commit()
    return {"message": "Dashboard deleted."}