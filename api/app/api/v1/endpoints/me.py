import uuid

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user_id

router = APIRouter(tags=["me"])


@router.get("/me")
def me(user_id: uuid.UUID = Depends(get_current_user_id)):
    return {"user_id": user_id}
