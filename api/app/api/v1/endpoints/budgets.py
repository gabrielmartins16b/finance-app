import uuid
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_id
from app.core.database import get_db
from app.models import Budget, Category, Transaction, TransactionType
from app.schemas.finance import BudgetOut, BudgetUpsert
from app.services.summary import compute_remaining

router = APIRouter(prefix='/budgets', tags=['budgets'])

def month_range(month: str) -> tuple[date, date]:
    year, mon = map(int, month.split('-'))
    if not 1 <= mon <= 12:
        raise HTTPException(status_code=422, detail='Mês inválido')
    start = date(year, mon, 1)
    end = date(year + (mon == 12), (mon % 12) + 1, 1)
    return start, end


def spent_by_category(db: Session, user_id: uuid.UUID, start: date, end: date) -> dict:
    rows = db.execute(
        select(Transaction.category_id, func.sum(Transaction.amount_cents))
        .where(
            Transaction.user_id == user_id,
            Transaction.type == TransactionType.expense,
            Transaction.date >= start,
            Transaction.date < end,
        )
        .group_by(Transaction.category_id)
    ).all()
    return {cid: int(total) for cid, total in rows}


@router.get('', response_model=list[BudgetOut])
def list_budgets(
    month: str = Query(pattern=r'^\d{4}-\d{2}$', description='Ex.: 2026-12'),
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    start, end = month_range(month)
    spent = spent_by_category(db, user_id, start, end)
    rows = db.execute(
        select(Budget, Category.name)
        .join(Category, Category.id == Budget.category_id)
        .where(Budget.user_id == user_id, Budget.month == start)
    ).all()
    return [
        BudgetOut(
            category_id=b.category_id,
            category_name=name,
            month=month,
            planned_cents=b.amount_cents,
            spent_cents=spent.get(b.category_id, 0),
            remaining_cents=compute_remaining(b.amount_cents, spent.get(b.category_id, 0)),
        )
        for b, name in rows
    ]


@router.put('', response_model=BudgetOut)
def set_budget(
    body: BudgetUpsert,
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    start, end = month_range(body.month)

    category = db.scalar(
        select(Category).where(
            Category.id == body.category_id,
            or_(Category.user_id.is_(None), Category.user_id == user_id),
        )
    )
    if category is None:
        raise HTTPException(status_code=404, detail='Categoria não encontrada')

    budget = db.scalar(
        select(Budget).where(
            Budget.user_id == user_id,
            Budget.category_id == body.category_id,
            Budget.month == start,
        )
    )
    if budget is None:
        budget = Budget(
            user_id=user_id,
            category_id=body.category_id,
            month=start,
            amount_cents=body.amount_cents,
        )
        db.add(budget)
    else:
        budget.amount_cents = body.amount_cents
    db.commit()

    spent = spent_by_category(db, user_id, start, end).get(body.category_id, 0)
    return BudgetOut(
        category_id=body.category_id,
        category_name=category.name,
        month=body.month,
        planned_cents=body.amount_cents,
        spent_cents=spent,
        remaining_cents=compute_remaining(body.amount_cents, spent),
    )