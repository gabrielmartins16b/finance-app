import uuid

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_id
from app.core.database import get_db
from app.models import Account
from app.schemas.finance import AccountCreate, AccountOut

router = APIRouter(prefix="/accounts", tags=["accounts"])


@router.get("", response_model=list[AccountOut])
def list_accounts(user_id: uuid.UUID = Depends(get_current_user_id), db: Session = Depends(get_db)):
    return db.scalars(select(Account).where(Account.user_id == user_id)).all()


@router.post("", response_model=AccountOut, status_code=201)
def create_account(
    body: AccountCreate,
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    account = Account(user_id=user_id, **body.model_dump())
    db.add(account)
    db.commit()
    return account
