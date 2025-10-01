from __future__ import annotations

import logging
from decimal import Decimal

from celery import Celery
from celery.schedules import crontab
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.transaction import Transaction
from app.services.web3_service import get_erc20_contract, get_web3

logger = logging.getLogger(__name__)

celery_app = Celery(
    "web3-backend-hybrid",
    broker=settings.redis_url,
    backend=settings.redis_url,
)

celery_app.conf.beat_schedule = {
    "poll-transfer-events": {
        "task": "app.worker.sync_transfer_events",
        "schedule": crontab(minute="*"),  # run every minute
    }
}

celery_app.conf.timezone = "UTC"

_last_block_seen: int | None = None


def _upsert_transaction(db: Session, tx_hash: str, from_address: str, to_address: str, value: str) -> None:
    if db.query(Transaction).filter(Transaction.tx_hash == tx_hash).first():
        return

    tx = Transaction(
        tx_hash=tx_hash,
        from_address=from_address,
        to_address=to_address,
        token_address=get_erc20_contract().address,
        value=value,
        status="confirmed",
    )
    db.add(tx)
    db.commit()


@celery_app.task
def sync_transfer_events() -> int:
    global _last_block_seen

    web3 = get_web3()
    contract = get_erc20_contract()

    latest_block = web3.eth.block_number
    from_block = _last_block_seen + 1 if _last_block_seen is not None else latest_block

    if from_block > latest_block:
        return 0

    try:
        logs = contract.events.Transfer().get_logs(fromBlock=from_block, toBlock=latest_block)
    except ValueError as exc:
        logger.warning("Failed to fetch logs: %s", exc)
        return 0

    inserted = 0
    db = SessionLocal()
    try:
        for log in logs:
            tx_hash = log["transactionHash"].hex()
            args = log["args"]
            value = Decimal(args["value"])  # raw value
            _upsert_transaction(
                db,
                tx_hash=tx_hash,
                from_address=args["from"],
                to_address=args["to"],
                value=str(value),
            )
            inserted += 1
    finally:
        db.close()

    _last_block_seen = latest_block

    if inserted:
        logger.info("Stored %s transfer events up to block %s", inserted, latest_block)
    return inserted
