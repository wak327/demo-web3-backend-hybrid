from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_current_user
from app.models.user import User
from app.services.web3_service import fetch_transactions

router = APIRouter()


@router.get("/transactions/{address}")
def list_transactions(
    address: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    _: User = Depends(get_current_user),
) -> dict:
    try:
        return fetch_transactions(address, page=page, offset=page_size)
    except Exception as exc:  # requests.HTTPError etc.
        raise HTTPException(status_code=400, detail=str(exc)) from exc
