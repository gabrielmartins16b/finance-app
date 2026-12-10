import uuid
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_id
from app.core.database import get_db
from app.models import Bill, BillStatus
from app.schemas.finance import BillCreate, BillOut

router = APIRouter(prefix='/bills', tags=['bills'])


@router.get('', response_model=list[BillOut])
def list_bills(
    status: BillStatus | None = None,
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    stmt = select(Bill).where(Bill.user_id == user_id)
    if status:
        stmt = stmt.where(Bill.status == status)
    return db.scalars(stmt.order_by(Bill.due_date)).all()


@router.get('/upcoming', response_model=list[BillOut])
def upcoming_bills(
    days: int = Query(7, ge=1, le=60),
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    """Contas pendentes que vencem nos próximos N dias (inclui as atrasadas)."""
    limit_date = date.today() + timedelta(days=days)
    stmt = (
        select(Bill)
        .where(Bill.user_id == user_id, Bill.status == BillStatus.pending, Bill.due_date <= limit_date)
        .order_by(Bill.due_date)
    )
    return db.scalars(stmt).all()


@router.post('', response_model=BillOut, status_code=201)
def create_bill(
    body: BillCreate,
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    bill = Bill(user_id=user_id, **body.model_dump())
    db.add(bill)
    db.commit()
    return bill


@router.patch('/{bill_id}/pay', response_model=BillOut)
def pay_bill(
    bill_id: uuid.UUID,
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    bill = db.scalar(select(Bill).where(Bill.id == bill_id, Bill.user_id == user_id))
    if bill is None:
        raise HTTPException(status_code=404, detail='Conta não encontrada')
    bill.status = BillStatus.paid
    bill.paid_at = datetime.now(timezone.utc)
    db.commit()
    return bill