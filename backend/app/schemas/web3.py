from decimal import Decimal

from pydantic import BaseModel, Field


class WalletBalanceResponse(BaseModel):
    address: str
    balance_wei: int
    balance_eth: Decimal


class TokenBalanceResponse(BaseModel):
    address: str
    token_address: str
    balance_raw: int
    balance: Decimal
    decimals: int


class TransferRequest(BaseModel):
    from_address: str = Field(..., description="Sender address linked to the configured private key")
    to_address: str
    amount: Decimal = Field(..., description="Human-readable token amount (not Wei)")
    token_address: str | None = None
