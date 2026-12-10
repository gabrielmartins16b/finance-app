from app.services.summary import compute_balance, compute_remaining


def test_saldo():
    assert compute_balance(500_000, 320_050) == 179_950


def test_orcamento_estourado_fica_negativo():
    assert compute_remaining(10_000, 12_000) == -2_000