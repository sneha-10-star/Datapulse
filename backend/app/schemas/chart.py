from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ChartSpec(BaseModel):
    id: str | None = Field(default=None, max_length=64)
    type: Literal["bar", "line", "area", "pie", "scatter", "histogram"]
    x: str = Field(..., min_length=1, max_length=255)
    y: str | None = Field(default=None, max_length=255)
    agg: Literal["count", "sum", "mean", "median", "min", "max"] = "count"
    top_n: int = Field(default=10, ge=2, le=50)
    title: str | None = Field(default=None, max_length=150)


class DashboardIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    dataset_id: int
    charts: list[ChartSpec] = Field(default_factory=list, max_length=24)


class DashboardSummary(BaseModel):
    id: int
    name: str
    dataset_id: int
    dataset_name: str | None = None
    chart_count: int
    updated_at: datetime