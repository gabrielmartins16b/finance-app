# import uuid
# from datetime import date

# from fastapi import APIRouter, Depends, Query
# from sqlalchemy import func, select
# from sqlalchemy.orm import Session

# from app.api.deps import get_current_user_id
# from app.core.database import get_db
# from app.models import Category, Transaction, TransactionType
# from app.schemas.finance import CategorySummary, MonthlySummary
# from app.services.summary import compute_balance

# router = APIRouter(prefix="/summary", tags=["summary"])


# @router.get("", response_model=MonthlySummary)
# def monthly_summary(
#     month: str = Query(pattern=r"^\d{4}-\d{2}$", description="Ex.: 2026-11"),
#     user_id: uuid.UUID = Depends(get_current_user_id),
#     db: Session = Depends(get_db),
# ):
#     year, mon = map(int, month.split("-"))
#     start = date(year, mon, 1)
#     end = date(year + (mon == 12), (mon % 12) + 1, 1)

#     base = (Transaction.user_id == user_id, Transaction.date >= start, Transaction.date < end)

#     def total(tx_type: TransactionType) -> int:
#         stmt = select(func.coalesce(func.sum(Transaction.amount_cents), 0)).where(
#             *base, Transaction.type == tx_type
#         )
#         return int(db.scalar(stmt))

#     income, expense = total(TransactionType.income), total(TransactionType.expense)

#     rows = db.execute(
#         select(Transaction.category_id, Category.name, func.sum(Transaction.amount_cents))
#         .join(Category, Category.id == Transaction.category_id, isouter=True)
#         .where(*base, Transaction.type == TransactionType.expense)
#         .group_by(Transaction.category_id, Category.name)
#     ).all()

#     return MonthlySummary(
#         month=month,
#         income_cents=income,
#         expense_cents=expense,
#         balance_cents=compute_balance(income, expense),
#         by_category=[
#             CategorySummary(category_id=cid, category_name=name or "Sem categoria", total_cents=int(t))
#             for cid, name, t in rows
#         ],
#     )
