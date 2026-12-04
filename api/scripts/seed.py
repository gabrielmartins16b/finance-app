from sqlalchemy import select

from app.core.database import SessionLocal
from app.models import Category, TransactionType

DEFAULTS = {
    TransactionType.expense: [
        'Alimentação', 'Mercado', 'Transporte', 'Moradia', 'Saúde',
        'Educação', 'Lazer', 'Compras', 'Contas e serviços', 'Outros',
    ],
    TransactionType.income: ['Salário', 'Freelance', 'Investimentos', 'Outras receitas'],
}


def run() -> None:
    with SessionLocal() as db:
        created = 0
        for tx_type, names in DEFAULTS.items():
            for name in names:
                exists = db.scalar(
                    select(Category.id).where(
                        Category.user_id.is_(None),
                        Category.name == name,
                        Category.type == tx_type,
                    )
                )
                if not exists:
                    db.add(Category(name=name, type=tx_type))
                    created += 1
        db.commit()
        print(f'{created} categorias criadas')


if __name__ == '__main__':
    run()