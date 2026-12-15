from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.dataset import CleanStep


class PipelineIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    description: str | None = Field(default=None, max_length=1000)
    dataset_id: int | None = None  # optional sample dataset, only used to show column names
    steps: list[CleanStep] = Field(..., min_length=1, max_length=30)


class PipelineRunIn(BaseModel):
    dataset_id: int  # the dataset this run is applied to


class PipelineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None = None
    dataset_id: int | None = None
    dataset_name: str | None = None
    steps: list[dict[str, Any]]
    last_status: str | None = None
    created_at: datetime
    updated_at: datetime


class PipelineRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pipeline_id: int
    source_dataset_id: int | None = None
    status: str
    logs: list[dict[str, Any]] | None = None
    rows_before: int | None = None
    rows_after: int | None = None
    output_dataset_id: int | None = None
    error: str | None = None
    started_at: datetime
    finished_at: datetime | None = None