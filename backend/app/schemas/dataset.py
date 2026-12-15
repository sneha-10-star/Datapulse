from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class DatasetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    original_filename: str
    file_type: str
    source: str
    row_count: int
    column_count: int
    size_bytes: int
    quality_score: float | None = None
    parent_id: int | None = None
    created_at: datetime


class CleanStep(BaseModel):
    type: str = Field(..., min_length=1, max_length=50)
    params: dict[str, Any] = Field(default_factory=dict)


class CleanRequest(BaseModel):
    steps: list[CleanStep] = Field(..., min_length=1, max_length=30)
    output_name: str | None = Field(default=None, max_length=150)
    dry_run: bool = False