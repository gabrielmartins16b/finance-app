from datetime import date

from app.services.invoice import invoice_due_date_for_purchase, invoice_period


def test_compra_antes_do_fechamento():
    # fecha dia 10, vence dia 17
    assert invoice_due_date_for_purchase(date(2026, 12, 8), 10, 17) == date(2026, 12, 17)


def test_compra_depois_do_fechamento_vai_para_o_mes_seguinte():
    assert invoice_due_date_for_purchase(date(2026, 12, 12), 10, 17) == date(2027, 1, 17)


def test_vencimento_no_mes_seguinte_ao_fechamento():
    # fecha dia 25, vence dia 5
    assert invoice_due_date_for_purchase(date(2026, 12, 20), 25, 5) == date(2027, 1, 5)


def test_periodo_da_fatura():
    start, end, due = invoice_period(2026, 12, 10, 17)
    assert (start, end, due) == (date(2026, 11, 11), date(2026, 12, 10), date(2026, 12, 17))


def test_periodo_com_virada_de_ano():
    start, end, due = invoice_period(2027, 1, 25, 5)
    assert (start, end, due) == (date(2026, 11, 26), date(2026, 12, 25), date(2027, 1, 5))