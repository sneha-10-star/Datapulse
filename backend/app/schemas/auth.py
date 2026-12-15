import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def check_password_strength(password: str) -> str:
    if len(password) < 8:
        raise ValueError("Use at least 8 characters.")
    if len(password.encode("utf-8")) > 72:
        raise ValueError("Use at most 72 characters.")
    if re.search(r"\s", password):
        raise ValueError("Password cannot contain spaces.")
    if not re.search(r"[A-Z]", password):
        raise ValueError("Include at least one uppercase letter.")
    if not re.search(r"[a-z]", password):
        raise ValueError("Include at least one lowercase letter.")
    if not re.search(r"\d", password):
        raise ValueError("Include at least one number.")
    if not re.search(r"[^A-Za-z0-9]", password):
        raise ValueError("Include at least one special character.")
    return password


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = " ".join(value.split())
        if len(value) < 2 or len(value) > 60:
            raise ValueError("Name must be 2 to 60 characters.")
        if not value[0].isalpha() or not all(ch.isalpha() or ch in " .'-" for ch in value):
            raise ValueError("Name can contain only letters, spaces, . ' and -.")
        return value

    @field_validator("email")
    @classmethod
    def lowercase_email(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("password")
    @classmethod
    def strong_password(cls, value: str) -> str:
        return check_password_strength(value)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = False

    @field_validator("email")
    @classmethod
    def lowercase_email(cls, value: str) -> str:
        return value.strip().lower()


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    is_active: bool
    created_at: datetime


class RegisterResponse(BaseModel):
    message: str
    user: UserResponse


class SessionResponse(BaseModel):
    user: UserResponse
    csrf_token: str
    message: str | None = None


class MessageResponse(BaseModel):
    message: str