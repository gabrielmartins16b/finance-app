import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_id
from app.core.database import get_db
from app.models import Account, Category, CreditCard, Transaction
from app.schemas.finance import TransactionCreate, TransactionOut

router = APIRouter(prefix="/transactions", tags=["transactions"])


@router.get("", response_model=list[TransactionOut])
def list_transactions(
    start: date | None = None,
    end: date | None = None,
    category_id: uuid.UUID | None = None,
    limit: int = Query(50, le=200),
    offset: int = 0,
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    stmt = select(Transaction).where(Transaction.user_id == user_id)
    if start:
        stmt = stmt.where(Transaction.date >= start)
    if end:
        stmt = stmt.where(Transaction.date <= end)
    if category_id:
        stmt = stmt.where(Transaction.category_id == category_id)
    stmt = stmt.order_by(Transaction.date.desc()).limit(limit).offset(offset)
    return db.scalars(stmt).all()


@router.post('', response_model=TransactionOut, status_code=201)
def create_transaction(
    body: TransactionCreate,
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    account = db.scalar(
        select(Account).where(Account.id == body.account_id, Account.user_id == user_id)
    )
    if account is None:
        raise HTTPException(status_code=404, detail='Conta não encontrada')

    if body.card_id is not None:
        card = db.scalar(
            select(CreditCard).where(CreditCard.id == body.card_id, CreditCard.user_id == user_id)
        )
        if card is None:
            raise HTTPException(status_code=404, detail='Cartão não encontrado')
        if body.type != TransactionType.expense:
            raise HTTPException(status_code=422, detail='Cartão só aceita despesas')

    if body.category_id is not None:
        category = db.scalar(
            select(Category).where(
                Category.id == body.category_id,
                or_(Category.user_id.is_(None), Category.user_id == user_id),
            )
        )
        if category is None:
            raise HTTPException(status_code=404, detail='Categoria não encontrada')

    tx = Transaction(user_id=user_id, **body.model_dump())
    db.add(tx)
    db.commit()
    return tx