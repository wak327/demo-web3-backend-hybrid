# Web3 Backend Hybrid

This sample project demonstrates a hybrid Web3 backend using **Python (FastAPI + Celery)**, **Go (net/http + go-ethereum)**, and a **Next.js frontend**. It connects to the Ethereum testnet via Infura/Alchemy, supports JWT authentication, ERC-20 token interactions, and showcases background workers reacting to transfer events.

## Project Structure

```
backend/         # FastAPI application, SQLAlchemy models, Celery worker
backend/app      # Application package
backend/app/contracts/erc20_abi.json  # Sample ERC-20 ABI placeholder
backend/Dockerfile

go-service/      # Go microservice using go-ethereum
frontend/        # Next.js + Tailwind frontend

docker-compose.yml
.env.example
```

## Prerequisites

- Docker + Docker Compose
- Infura or Alchemy project for Ethereum RPC
- Etherscan API key for transaction history

## Quick Start

1. Copy `.env.example` to `.env` and fill in the values:

   ```bash
   cp .env.example .env
   ```

2. Start the stack:

   ```bash
   docker compose up --build
   ```

3. Services:
   - FastAPI backend: http://localhost:8000 (Swagger at /docs)
   - Go microservice: http://localhost:8080
   - Next.js frontend: http://localhost:3000

## Development Notes

- The backend uses SQLAlchemy + PostgreSQL to store users and transactions.
- JWT authentication is implemented with PyJWT.
- ERC-20 transfers are submitted with Web3.py, and Celery listens for Transfer events.
- The Go service demonstrates lower-level RPC calls (balance, send raw tx, latest block).
- The frontend consumes both services via axios and Tailwind UI.

## Database Migrations

Alembic is configured inside `backend/`. To create a migration while the backend container is running:

```bash
docker compose exec backend alembic revision --autogenerate -m "message"
docker compose exec backend alembic upgrade head
```

## Testing

Add your preferred testing tools (pytest, go test, jest) as you extend the project.

## Secrets

Never commit real private keys. Use docker secrets or environment variables for sensitive values in production.
