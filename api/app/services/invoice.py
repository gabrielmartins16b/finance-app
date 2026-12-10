from calendar import monthrange
from datetime import date, timedelta


def _clamp(year: int, month: int, day: int) -> date:
    """Dia 31 em mês de 30 dias vira o último dia do mês."""
    return date(year, month, min(day, monthrange(year, month)[1]))


def _prev_month(year: int, month: int) -> tuple[int, int]:
    return (year - 1, 12) if month == 1 else (year, month - 1)


def _next_month(year: int, month: int) -> tuple[int, int]:
    return (year + 1, 1) if month == 12 else (year, month + 1)


def invoice_due_date_for_purchase(purchase: date, closing_day: int, due_day: int) -> date:
    """Vencimento da fatura em que uma compra cai."""
    closing = _clamp(purchase.year, purchase.month, closing_day)
    cy, cm = (purchase.year, purchase.month) if purchase <= closing else _next_month(
        purchase.year, purchase.month
    )
    dy, dm = (cy, cm) if due_day > closing_day else _next_month(cy, cm)
    return _clamp(dy, dm, due_day)


def invoice_period(year: int, month: int, closing_day: int, due_day: int):
    """Para a fatura que vence em year-month, devolve (inicio, fim, vencimento).

    Compras de `inicio` a `fim` (inclusive) pertencem a essa fatura.
    """
    cy, cm = (year, month) if due_day > closing_day else _prev_month(year, month)
    end = _clamp(cy, cm, closing_day)
    py, pm = _prev_month(cy, cm)
    start = _clamp(py, pm, closing_day) + timedelta(days=1)
    return start, end, _clamp(year, month, due_day)