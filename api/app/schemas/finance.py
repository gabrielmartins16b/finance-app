import uuid
from datetime import date

from pydantic import BaseModel, ConfigDict, Field

from app.models.finance import BillStatus, TransactionType


class AccountCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    kind: str = "checking"
    initial_balance_cents: int = 0


class AccountOut(AccountCreate):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    type: TransactionType


class TransactionCreate(BaseModel):
    account_id: uuid.UUID
    category_id: uuid.UUID | None = None
    type: TransactionType
    amount_cents: int = Field(gt=0, description="Valor em centavos, sempre positivo")
    date: date
    description: str = ""
    card_id: uuid.UUID | None = None


class TransactionOut(TransactionCreate):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID


class CategorySummary(BaseModel):
    category_id: uuid.UUID | None
    category_name: str
    total_cents: int


class MonthlySummary(BaseModel):
    month: str
    income_cents: int
    expense_cents: int
    balance_cents: int
    by_category: list[CategorySummary]

class BudgetUpsert(BaseModel):
    category_id: uuid.UUID
    month: str = Field(pattern=r'^\d{4}-\d{2}$', description='Ex.: 2026-12')
    amount_cents: int = Field(ge=0, description='Limite do mês, em centavos')

class BudgetOut(BaseModel):
    category_id: uuid.UUID
    category_name: str
    month: str
    planned_cents: int 
    spent_cents: int
    remaining_cents: int

class CardCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    limit_cents: int = Field(ge=0, default=0)
    closing_day: int = Field(ge=1, le=31)
    due_day: int = Field(ge=1, le=31)


class CardOut(CardCreate):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID


class InvoiceOut(BaseModel):
    card_id: uuid.UUID
    month: str
    due_date: date
    period_start: date
    period_end: date
    total_cents: int
    transactions: list[TransactionOut]


class BillCreate(BaseModel):
    description: str = Field(min_length=1, max_length=255)
    amount_cents: int = Field(gt=0)
    due_date: date


class BillOut(BillCreate):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    status: BillStatus