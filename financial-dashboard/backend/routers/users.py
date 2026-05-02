"""
Public user profiles and portfolio discovery.
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from database import get_db
from auth import get_optional_user
import models

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("")
def list_public_users(
    search: Optional[str] = Query(default=None),
    skip: int = 0,
    limit: int = Query(default=20, le=100),
    db: Session = Depends(get_db),
):
    """List users who have at least one public portfolio."""
    query = (
        db.query(models.User)
        .join(models.Portfolio)
        .filter(models.Portfolio.is_public == True)
        .distinct()
    )
    if search:
        query = query.filter(
            (models.User.username.ilike(f"%{search}%")) |
            (models.User.display_name.ilike(f"%{search}%"))
        )
    users = query.offset(skip).limit(limit).all()
    return [
        {
            "id": u.id,
            "username": u.username,
            "display_name": u.display_name,
            "bio": u.bio,
            "portfolio_count": sum(1 for p in u.portfolios if p.is_public),
        }
        for u in users
    ]


@router.get("/{username}")
def get_user_profile(
    username: str,
    current_user: Optional[models.User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    user = db.query(models.User).filter(models.User.username == username).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    is_self = current_user and current_user.id == user.id

    portfolios = db.query(models.Portfolio).filter(
        models.Portfolio.user_id == user.id,
        models.Portfolio.is_public == True,
    ).all()

    # Check subscription status
    is_subscribed = False
    if current_user and not is_self:
        sub = db.query(models.Subscription).filter(
            models.Subscription.subscriber_id == current_user.id,
            models.Subscription.creator_id == user.id,
            models.Subscription.status == models.SubscriptionStatus.active,
        ).first()
        is_subscribed = sub is not None

    return {
        "id": user.id,
        "username": user.username,
        "display_name": user.display_name,
        "bio": user.bio,
        "is_self": is_self,
        "is_subscribed": is_subscribed,
        "portfolios": [
            {
                "id": p.id,
                "name": p.name,
                "description": p.description,
                "holdings_public": p.holdings_public,
                "holding_count": len(p.holdings),
            }
            for p in portfolios
        ],
    }
