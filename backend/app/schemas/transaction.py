from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class TransactionBase(BaseModel):
    tx_hash: str = Field(..., alias="txHash")
    from_address: str
    to_address: str
    token_address: str | None = None
    value: str
    status: str = "pending"


class TransactionCreate(TransactionBase):
    user_id: int | None = None


class TransactionRead(TransactionBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
