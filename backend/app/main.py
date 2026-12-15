from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import app.models  # noqa: F401
from app.core.config import settings
from app.core.deps import CSRF_HEADER
from app.database import Base, engine
from app.routes import auth as auth_routes
from app.routes import charts as chart_routes
from app.routes import dashboard as dashboard_routes
from app.routes import datasets as dataset_routes
from app.routes import pipelines as pipeline_routes
from app.routes import reports as report_routes
from app.routes import saved_dashboards as saved_dashboard_routes

FIELD_LABELS = {"name": "Full name", "email": "Email", "password": "Password"}


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    Path(settings.STORAGE_DIR).mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(title="DataPulse API", version="3.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", CSRF_HEADER],
    expose_headers=["Content-Disposition"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError):
    errors = []
    for err in exc.errors():
        field = str(err["loc"][-1]) if err["loc"] else "body"
        message = err["msg"].removeprefix("Value error, ")
        label = FIELD_LABELS.get(field, field.replace("_", " ").capitalize())
        errors.append({"field": field, "message": f"{label}: {message}"})
    detail = errors[0]["message"] if errors else "Invalid input."
    return JSONResponse(status_code=422, content={"detail": detail, "errors": errors})


app.include_router(auth_routes.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(dataset_routes.router, prefix="/api/datasets", tags=["Datasets"])
app.include_router(pipeline_routes.router, prefix="/api/pipelines", tags=["Pipelines"])
app.include_router(report_routes.router, prefix="/api/reports", tags=["Reports"])
app.include_router(dashboard_routes.router, prefix="/api/dashboard", tags=["Dashboard"])
app.include_router(chart_routes.router, prefix="/api/charts", tags=["Charts"])
app.include_router(saved_dashboard_routes.router, prefix="/api/saved-dashboards", tags=["Saved dashboards"])


@app.get("/api/health", tags=["System"])
def health():
    return {"status": "ok"}