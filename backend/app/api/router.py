from fastapi import APIRouter

from app.api.endpoints import auth, token, transactions, wallet

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(wallet.router, tags=["wallet"])
api_router.include_router(token.router, tags=["token"])
api_router.include_router(transactions.router, tags=["transactions"])
