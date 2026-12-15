from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, verify_csrf
from app.database import get_db
from app.models.user import User
from app.schemas.chart import ChartSpec
from app.schemas.dataset import DatasetOut
from app.services.chart_service import ChartError, build_chart, describe_columns, suggest_charts
from app.services.dataset_service import get_owned_dataset, load_dataframe

router = APIRouter()


@router.get("/{dataset_id}/suggestions")
def get_suggestions(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds = get_owned_dataset(db, user.id, dataset_id)
    df = load_dataframe(ds)
    return {
        "dataset": DatasetOut.model_validate(ds).model_dump(mode="json"),
        "columns": describe_columns(df),
        "suggestions": suggest_charts(df),
    }


@router.post("/{dataset_id}/data", dependencies=[Depends(verify_csrf)])
def get_chart_data(
    dataset_id: int,
    spec: ChartSpec,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    ds = get_owned_dataset(db, user.id, dataset_id)
    df = load_dataframe(ds)
    try:
        return build_chart(df, spec.model_dump())
    except ChartError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from None
    except Exception:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "This chart could not be built from the selected columns.") from None