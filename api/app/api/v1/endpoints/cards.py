import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_id
from app.core.database import get_db
from app.models import CreditCard, Transaction, TransactionType
from app.schemas.finance import CardCreate, CardOut, InvoiceOut, TransactionOut
from app.services.invoice import invoice_period

router = APIRouter(prefix='/cards', tags=['cards'])


@router.get('', response_model=list[CardOut])
def list_cards(user_id: uuid.UUID = Depends(get_current_user_id), db: Session = Depends(get_db)):
    return db.scalars(select(CreditCard).where(CreditCard.user_id == user_id)).all()


@router.post('', response_model=CardOut, status_code=201)
def create_card(
    body: CardCreate,
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    card = CreditCard(user_id=user_id, **body.model_dump())
    db.add(card)
    db.commit()
    return card


@router.get('/{card_id}/invoice', response_model=InvoiceOut)
def get_invoice(
    card_id: uuid.UUID,
    month: str = Query(pattern=r'^\d{4}-\d{2}$', description='Mês de VENCIMENTO. Ex.: 2026-12'),
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    card = db.scalar(
        select(CreditCard).where(CreditCard.id == card_id, CreditCard.user_id == user_id)
    )
    if card is None:
        raise HTTPException(status_code=404, detail='Cartão não encontrado')

    year, mon = map(int, month.split('-'))
    if not 1 <= mon <= 12:
        raise HTTPException(status_code=422, detail='Mês inválido')

    start, end, due = invoice_period(year, mon, card.closing_day, card.due_day)
    txs = db.scalars(
        select(Transaction)
        .where(
            Transaction.user_id == user_id,
            Transaction.card_id == card.id,
            Transaction.type == TransactionType.expense,
            Transaction.date >= start,
            Transaction.date <= end,
        )
        .order_by(Transaction.date.desc())
    ).all()

    return InvoiceOut(
        card_id=card.id,
        month=month,
        due_date=due,
        period_start=start,
        period_end=end,
        total_cents=sum(t.amount_cents for t in txs),
        transactions=[TransactionOut.model_validate(t) for t in txs],
    )