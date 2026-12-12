"""Routes de gestion des notifications BizPilot."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.notification import Notification
from app.routers.auth import get_current_user


router = APIRouter(
    prefix="/notifications",
    tags=["Notifications"],
)


@router.get("/")
def lister_notifications(
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    notifications = db.scalars(
        select(Notification)
        .where(Notification.utilisateur_id == utilisateur.id)
        .order_by(Notification.cree_le.desc())
    ).all()

    return notifications


@router.get("/non-lues/count")
def compter_notifications_non_lues(
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    nombre = db.scalar(
        select(func.count(Notification.id)).where(
            Notification.utilisateur_id == utilisateur.id,
            Notification.est_lue.is_(False),
        )
    )

    return {"nombre": nombre or 0}


@router.patch("/{notification_id}/lire")
def marquer_notification_lue(
    notification_id: UUID,
    db: Session = Depends(get_db),
    utilisateur=Depends(get_current_user),
):
    notification = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.utilisateur_id == utilisateur.id,
        )
    )

    if notification is None:
        raise HTTPException(
            status_code=404,
            detail="Notification introuvable.",
        )

    if not notification.est_lue:
        notification.est_lue = True
        notification.lue_le = func.now()
        db.commit()
        db.refresh(notification)

    return notification
