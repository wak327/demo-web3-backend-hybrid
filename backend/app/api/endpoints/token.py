from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.transaction import TransactionRead
from app.schemas.web3 import TokenBalanceResponse, TransferRequest
from app.services.web3_service import get_token_balance, send_token_transfer

router = APIRouter()


@router.get("/token/{address}/balance", response_model=TokenBalanceResponse)
def read_token_balance(
    address: str,
    token_address: str | None = Query(None, description="Override default token contract"),
    _: User = Depends(get_current_user),
) -> TokenBalanceResponse:
    balance = get_token_balance(address, token_address)
    return TokenBalanceResponse(**balance)


@router.post("/token/transfer", response_model=TransactionRead)
def token_transfer(
    payload: TransferRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TransactionRead:
    if payload.token_address is None:
        token_address = settings.erc20_contract_address
    else:
        token_address = payload.token_address

    try:
        result = send_token_transfer(
            from_address=payload.from_address,
            to_address=payload.to_address,
            amount=payload.amount,
            private_key=settings.private_key,
            token_address=token_address,
        )
    except ValueError as exc:  # from Web3 for invalid addresses
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    tx = Transaction(
        user_id=current_user.id,
        tx_hash=result["transaction_hash"],
        from_address=payload.from_address,
        to_address=payload.to_address,
        token_address=token_address,
        value=str(payload.amount),
        status="submitted",
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)

    return TransactionRead.from_orm(tx)
