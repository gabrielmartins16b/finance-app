import uuid

from fastapi import APIRouter, Depends
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_id
from app.core.database import get_db
from app.models import Category
from app.schemas.finance import CategoryOut

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[CategoryOut])
def list_categories(
    user_id: uuid.UUID = Depends(get_current_user_id), db: Session = Depends(get_db)
):
    # categorias padrao (user_id nulo) + as do usuario
    stmt = select(Category).where(or_(Category.user_id.is_(None), Category.user_id == user_id))
    return db.scalars(stmt).all()
