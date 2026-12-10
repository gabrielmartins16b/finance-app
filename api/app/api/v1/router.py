from fastapi import APIRouter

from app.api.v1.endpoints import accounts, bills, budgets, cards, categories, me, summary, transactions

api_router = APIRouter()
api_router.include_router(me.router)
api_router.include_router(accounts.router)
api_router.include_router(cards.router)
api_router.include_router(categories.router)
api_router.include_router(transactions.router)
api_router.include_router(summary.router)
api_router.include_router(budgets.router)
api_router.include_router(bills.router)
