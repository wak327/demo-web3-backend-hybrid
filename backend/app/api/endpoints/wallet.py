from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.web3 import WalletBalanceResponse
from app.services.web3_service import get_eth_balance

router = APIRouter()


@router.get("/wallet/{address}/balance", response_model=WalletBalanceResponse)
def read_wallet_balance(address: str, _: User = Depends(get_current_user)) -> WalletBalanceResponse:
    balance = get_eth_balance(address)
    return WalletBalanceResponse(**balance)
