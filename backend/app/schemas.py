from datetime import date
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator
from .categories import CATEGORY_KEYS, HELP_KEYS
from .guards import check_no_payment_demand

Role = Literal["creator", "donor", "both"]
Urgency = Literal["low", "medium", "high", "emergency"]


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    role: Role = "donor"


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshIn(BaseModel):
    refresh_token: str


class TokenOut(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    role: str
    full_name: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    full_name: str
    role: str
    is_verified: bool
    email_verified: bool
    is_suspended: bool


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    role: Optional[Role] = None


class WishIn(BaseModel):
    title: str = Field(min_length=5, max_length=160)
    description: str = Field(min_length=30, max_length=4000)
    category: str
    amount_minor: int = Field(ge=0, le=1_000_000_000)
    fulfilment_method: Literal["funding", "connection", "skills"] = "funding"
    profile_text: Optional[str] = Field(default=None, max_length=2000)
    city: str = Field(min_length=2, max_length=80)
    urgency: Urgency = "medium"
    anonymous: bool = True
    deadline: Optional[date] = None

    @model_validator(mode="after")
    def check_method(self):
        if self.fulfilment_method == "funding":
            if self.amount_minor <= 0:
                raise ValueError("Money wishes need an amount greater than zero")
        else:
            self.amount_minor = 0
            check_no_payment_demand(f"{self.title} {self.description} {self.profile_text or ''}")
        return self

    @field_validator("category")
    @classmethod
    def valid_category(cls, v: str) -> str:
        if v not in CATEGORY_KEYS:
            raise ValueError("Unknown category")
        return v


class WishUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=5, max_length=160)
    description: Optional[str] = Field(default=None, min_length=30, max_length=4000)
    category: Optional[str] = None
    amount_minor: Optional[int] = Field(default=None, gt=0, le=1_000_000_000)
    city: Optional[str] = Field(default=None, min_length=2, max_length=80)
    urgency: Optional[Urgency] = None
    anonymous: Optional[bool] = None
    deadline: Optional[date] = None
    profile_text: Optional[str] = Field(default=None, max_length=2000)

    @field_validator("category")
    @classmethod
    def valid_category(cls, v):
        if v is not None and v not in CATEGORY_KEYS:
            raise ValueError("Unknown category")
        return v


class ContributionIn(BaseModel):
    wish_id: int
    amount_minor: int = Field(gt=0, le=1_000_000_000)
    anonymous: bool = True
    message: Optional[str] = Field(default=None, max_length=500)


class ReviewIn(BaseModel):
    action: Literal["approve", "reject"]
    reason: Optional[str] = Field(default=None, max_length=500)


class AdminUserUpdate(BaseModel):
    is_suspended: Optional[bool] = None
    is_verified: Optional[bool] = None


class ClassifyIn(BaseModel):
    text: str = Field(min_length=10, max_length=4000)


class AssistIn(BaseModel):
    text: str = Field(min_length=3, max_length=4000)


class MatchIn(BaseModel):
    interests: list[str] = []
    budget_minor: Optional[int] = Field(default=None, gt=0)
    location: Optional[str] = None
    query: str = Field(default="", max_length=300)


class EmailIn(BaseModel):
    email: EmailStr


class ResetIn(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class TokenIn(BaseModel):
    token: str


class OfferIn(BaseModel):
    help_type: Literal["referral", "resume_review", "introduction", "interview_prep", "mentorship", "skills_session", "other"]
    message: str = Field(min_length=10, max_length=1000)
    contact: Optional[str] = Field(default=None, max_length=300)

    @field_validator("message")
    @classmethod
    def no_payment(cls, v):
        check_no_payment_demand(v)
        return v


class OfferReview(BaseModel):
    status: Literal["accepted", "declined"]


class CodeIn(BaseModel):
    code: str = Field(pattern=r"^\d{6}$")


class ResetCodeIn(BaseModel):
    email: EmailStr
    code: str = Field(pattern=r"^\d{6}$")
    new_password: str = Field(min_length=8, max_length=128)
