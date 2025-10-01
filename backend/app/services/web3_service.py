from __future__ import annotations

import json
from decimal import Decimal, getcontext
from functools import lru_cache
from pathlib import Path
from typing import Any

import requests
from web3 import HTTPProvider, Web3
from web3.middleware import geth_poa_middleware

from app.core.config import settings

getcontext().prec = 50


@lru_cache
def get_web3() -> Web3:
    provider = HTTPProvider(settings.infura_url)
    web3 = Web3(provider)
    # Inject PoA middleware for testnets like Goerli/Sepolia
    web3.middleware_onion.inject(geth_poa_middleware, layer=0)
    return web3


def _load_contract_abi() -> list[Any]:
    abi_path = Path(settings.erc20_contract_abi_path)
    if not abi_path.is_absolute():
        base_dir = Path(__file__).resolve().parent.parent
        candidate = base_dir / abi_path
        if not candidate.exists() and str(abi_path).startswith("app/"):
            candidate = base_dir / abi_path.as_posix().split("app/", 1)[1]
        abi_path = candidate
    if not abi_path.exists():
        raise FileNotFoundError(f"ERC20 ABI file not found at {abi_path}")
    with abi_path.open() as fh:
        return json.load(fh)


@lru_cache
def get_erc20_contract(token_address: str | None = None):
    web3 = get_web3()
    checksum_address = Web3.to_checksum_address(token_address or settings.erc20_contract_address)
    abi = _load_contract_abi()
    return web3.eth.contract(address=checksum_address, abi=abi)


def get_eth_balance(address: str) -> dict[str, Any]:
    web3 = get_web3()
    checksum_address = Web3.to_checksum_address(address)
    wei_balance = web3.eth.get_balance(checksum_address)
    eth_balance = Web3.from_wei(wei_balance, "ether")
    return {
        "address": checksum_address,
        "balance_wei": wei_balance,
        "balance_eth": Decimal(str(eth_balance)),
    }


def get_token_balance(address: str, token_address: str | None = None) -> dict[str, Any]:
    web3 = get_web3()
    contract = get_erc20_contract(token_address)
    checksum_holder = Web3.to_checksum_address(address)

    decimals = contract.functions.decimals().call()
    raw_balance = contract.functions.balanceOf(checksum_holder).call()
    human_balance = Decimal(raw_balance) / Decimal(10) ** Decimal(decimals)

    return {
        "address": checksum_holder,
        "token_address": contract.address,
        "balance_raw": raw_balance,
        "balance": human_balance,
        "decimals": decimals,
    }


def send_token_transfer(
    from_address: str,
    to_address: str,
    amount: Decimal,
    private_key: str,
    token_address: str | None = None,
) -> dict[str, Any]:
    web3 = get_web3()
    contract = get_erc20_contract(token_address)

    checksum_from = Web3.to_checksum_address(from_address)
    checksum_to = Web3.to_checksum_address(to_address)

    decimals = contract.functions.decimals().call()
    value = int(amount * (Decimal(10) ** Decimal(decimals)))

    nonce = web3.eth.get_transaction_count(checksum_from)
    gas_price = web3.eth.gas_price

    tx = contract.functions.transfer(checksum_to, value).build_transaction(
        {
            "chainId": web3.eth.chain_id,
            "gas": 120000,  # ample gas for ERC20 transfer
            "gasPrice": gas_price,
            "nonce": nonce,
        }
    )

    signed_tx = web3.eth.account.sign_transaction(tx, private_key=private_key)
    tx_hash = web3.eth.send_raw_transaction(signed_tx.rawTransaction)

    return {"transaction_hash": tx_hash.hex(), "nonce": nonce, "gas_price": gas_price}


def fetch_transactions(address: str, page: int = 1, offset: int = 10) -> dict[str, Any]:
    params = {
        "module": "account",
        "action": "txlist",
        "address": address,
        "startblock": 0,
        "endblock": 99999999,
        "page": page,
        "offset": offset,
        "sort": "desc",
        "apikey": settings.etherscan_api_key,
    }
    response = requests.get("https://api.etherscan.io/api", params=params, timeout=15)
    response.raise_for_status()
    data = response.json()
    if data.get("status") != "1":
        return {"status": data.get("status"), "message": data.get("message"), "result": data.get("result", [])}
    return data
