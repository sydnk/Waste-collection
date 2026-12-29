from typing import Literal

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload

from .auth import CurrentUser, DbSession
from .models import PickupRequest, User
from .schemas import ApprovalUpdate, UserResponse


router = APIRouter(prefix="/api/admin", tags=["administration"])


def _require_admin(user: User) -> None:
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access is required.",
        )


@router.get("/summary")
def read_summary(user: CurrentUser, session: DbSession) -> dict[str, object]:
    _require_admin(user)
    pickup_count = session.scalar(select(func.count(PickupRequest.id))) or 0
    statuses = session.execute(
        select(PickupRequest.status, func.count(PickupRequest.id)).group_by(PickupRequest.status)
    ).all()
    pending_accounts = session.scalar(
        select(func.count(User.id)).where(User.approval_status == "pending")
    ) or 0
    return {
        "pickup_count": pickup_count,
        "pending_accounts": pending_accounts,
        "pickups_by_status": {name: count for name, count in statuses},
    }


@router.get("/users", response_model=list[UserResponse])
def list_users(
    user: CurrentUser,
    session: DbSession,
    approval_status: Literal["pending", "approved", "rejected"] | None = Query(default=None),
) -> list[UserResponse]:
    _require_admin(user)
    statement = select(User).order_by(User.created_at.desc())
    if approval_status:
        statement = statement.where(User.approval_status == approval_status)
    return [UserResponse.model_validate(item) for item in session.scalars(statement).all()]


@router.patch("/users/{user_id}/approval", response_model=UserResponse)
def update_approval(
    user_id: str,
    payload: ApprovalUpdate,
    user: CurrentUser,
    session: DbSession,
) -> UserResponse:
    _require_admin(user)
    target = session.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found.")
    if target.role not in {"collector", "organization"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only collector and organization access requests can be reviewed here.",
        )
    target.approval_status = payload.approval_status
    target.is_active = payload.approval_status == "approved"
    session.commit()
    session.refresh(target)
    return UserResponse.model_validate(target)


@router.get("/pickups")
def list_collection_records(
    user: CurrentUser,
    session: DbSession,
) -> list[dict[str, object]]:
    _require_admin(user)
    records = session.scalars(
        select(PickupRequest)
        .options(joinedload(PickupRequest.resident))
        .order_by(PickupRequest.created_at.desc())
        .limit(250)
    ).all()
    return [
        {
            "id": request.id,
            "resident_name": request.resident.full_name,
            "resident_phone": request.resident.phone,
            "waste_category": request.waste_category,
            "predicted_label": request.predicted_label,
            "confidence": request.confidence,
            "model_version": request.model_version,
            "classification_source": request.classification_source,
            "address": request.address,
            "division": request.division,
            "scheduled_at": request.scheduled_at.isoformat(),
            "status": request.status,
            "created_at": request.created_at.isoformat(),
        }
        for request in records
    ]
