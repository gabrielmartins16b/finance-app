"""Calculos financeiros. Mantenha funcoes puras e bem testadas."""


def compute_balance(income_cents: int, expense_cents: int) -> int:
    return income_cents - expense_cents

def compute_remaining(planned_cents: int, spent_cents: int) -> int:
    return planned_cents - spent_cents