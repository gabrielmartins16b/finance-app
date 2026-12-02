# FinApp API

## Rodar localmente
```bash
uv sync
copy .env.example .env      # Windows (no Linux/macOS: cp)
uv run uvicorn app.main:app --reload
```
- Health: http://localhost:8000/health
- Docs (Swagger): http://localhost:8000/docs

## Testes e lint
```bash
uv run pytest
uv run ruff check .
```

## Migrations (Alembic)
```bash
uv run alembic init migrations     # apenas na primeira vez
# em migrations/env.py: importe app.models e use Base.metadata como target_metadata
uv run alembic revision --autogenerate -m "tabelas iniciais"
uv run alembic upgrade head
```

## Regras do projeto
- Dinheiro sempre em centavos (inteiro).
- Toda tabela tem user_id; toda consulta filtra por user_id.
- Lancamentos nao sao apagados: use estorno (futuro).
