from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import ACCESS_COOKIE, CSRF_COOKIE, get_current_user, verify_csrf
from app.core.security import create_access_token, generate_csrf_token
from app.database import get_db
from app.models.user import User
from app.schemas.auth import (
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    RegisterResponse,
    SessionResponse,
    UserResponse,
)
from app.services.auth_service import (
    EmailAlreadyRegisteredError,
    InactiveUserError,
    InvalidCredentialsError,
    authenticate_user,
    create_user,
)

router = APIRouter()


def _set_cookie(response: Response, key: str, value: str, max_age: int | None) -> None:
    response.set_cookie(
        key=key,
        value=value,
        max_age=max_age,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path="/",
    )


def _clear_cookie(response: Response, key: str) -> None:
    response.delete_cookie(
        key=key,
        path="/",
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
    )


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    try:
        user = create_user(db, payload.name, payload.email, payload.password)
    except EmailAlreadyRegisteredError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from None
    return RegisterResponse(
        message="Account created successfully.",
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=SessionResponse)
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    try:
        user = authenticate_user(db, payload.email, payload.password)
    except InvalidCredentialsError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        ) from None
    except InactiveUserError:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated. Please contact support.",
        ) from None

    if payload.remember_me:
        lifetime = timedelta(days=settings.REMEMBER_ME_EXPIRE_DAYS)
        cookie_max_age: int | None = int(lifetime.total_seconds())
    else:
        lifetime = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        cookie_max_age = None

    token = create_access_token(str(user.id), lifetime)
    csrf_token = generate_csrf_token()
    _set_cookie(response, ACCESS_COOKIE, token, cookie_max_age)
    _set_cookie(response, CSRF_COOKIE, csrf_token, cookie_max_age)

    return SessionResponse(
        message="Signed in successfully.",
        user=UserResponse.model_validate(user),
        csrf_token=csrf_token,
    )


@router.get("/me", response_model=SessionResponse)
def me(request: Request, response: Response, current_user: User = Depends(get_current_user)):
    csrf_token = request.cookies.get(CSRF_COOKIE)
    if not csrf_token:
        csrf_token = generate_csrf_token()
        _set_cookie(response, CSRF_COOKIE, csrf_token, None)
    return SessionResponse(user=UserResponse.model_validate(current_user), csrf_token=csrf_token)


@router.post("/logout", response_model=MessageResponse, dependencies=[Depends(verify_csrf)])
def logout(response: Response):
    _clear_cookie(response, ACCESS_COOKIE)
    _clear_cookie(response, CSRF_COOKIE)
    return MessageResponse(message="Logged out successfully.")