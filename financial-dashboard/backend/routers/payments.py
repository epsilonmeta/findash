"""
Stripe payment integration for portfolio subscriptions.
Set STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY in .env
"""
from fastapi import APIRouter, Depends, HTTPException, Request, Header
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime, timedelta
from database import get_db
from auth import get_current_active_user
from config import settings
import models

router = APIRouter(prefix="/api/payments", tags=["payments"])

# Import stripe lazily so the app runs without Stripe configured
def get_stripe():
    import stripe
    if not settings.STRIPE_SECRET_KEY:
        raise HTTPException(status_code=503, detail="Payment service not configured")
    stripe.api_key = settings.STRIPE_SECRET_KEY
    return stripe


@router.get("/config")
def get_payment_config():
    return {
        "publishable_key": settings.STRIPE_PUBLISHABLE_KEY,
        "price_cents": settings.SUBSCRIPTION_PRICE_CENTS,
        "enabled": bool(settings.STRIPE_SECRET_KEY),
    }


@router.post("/subscribe/{creator_username}")
def create_subscription(
    creator_username: str,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Create a Stripe checkout session to subscribe to a creator's portfolio."""
    stripe = get_stripe()

    creator = db.query(models.User).filter(models.User.username == creator_username).first()
    if not creator:
        raise HTTPException(status_code=404, detail="Creator not found")
    if creator.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot subscribe to yourself")

    existing = db.query(models.Subscription).filter(
        models.Subscription.subscriber_id == current_user.id,
        models.Subscription.creator_id == creator.id,
        models.Subscription.status == models.SubscriptionStatus.active,
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Already subscribed")

    # Create or retrieve Stripe customer
    if not current_user.stripe_customer_id:
        customer = stripe.Customer.create(
            email=current_user.email,
            name=current_user.display_name or current_user.username,
            metadata={"user_id": str(current_user.id)},
        )
        current_user.stripe_customer_id = customer.id
        db.commit()

    # Create checkout session
    session = stripe.checkout.Session.create(
        customer=current_user.stripe_customer_id,
        payment_method_types=["card"],
        line_items=[{
            "price_data": {
                "currency": "usd",
                "unit_amount": settings.SUBSCRIPTION_PRICE_CENTS,
                "recurring": {"interval": "month"},
                "product_data": {
                    "name": f"Portfolio Access: {creator.display_name or creator.username}",
                    "description": f"Monthly subscription to view {creator_username}'s portfolio holdings",
                },
            },
            "quantity": 1,
        }],
        mode="subscription",
        success_url="http://localhost:5173/subscribe/success?session_id={CHECKOUT_SESSION_ID}",
        cancel_url=f"http://localhost:5173/user/{creator_username}",
        metadata={
            "subscriber_id": str(current_user.id),
            "creator_id": str(creator.id),
        },
    )
    return {"checkout_url": session.url}


@router.post("/webhook")
async def stripe_webhook(
    request: Request,
    stripe_signature: Optional[str] = Header(None, alias="stripe-signature"),
    db: Session = Depends(get_db),
):
    """Handle Stripe webhooks to update subscription status."""
    stripe = get_stripe()
    payload = await request.body()

    try:
        event = stripe.Webhook.construct_event(
            payload, stripe_signature, settings.STRIPE_WEBHOOK_SECRET
        )
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid webhook signature")

    if event["type"] == "checkout.session.completed":
        session_data = event["data"]["object"]
        meta = session_data.get("metadata", {})
        subscriber_id = int(meta.get("subscriber_id", 0))
        creator_id = int(meta.get("creator_id", 0))
        if subscriber_id and creator_id:
            existing = db.query(models.Subscription).filter(
                models.Subscription.subscriber_id == subscriber_id,
                models.Subscription.creator_id == creator_id,
            ).first()
            if existing:
                existing.status = models.SubscriptionStatus.active
                existing.stripe_subscription_id = session_data.get("subscription")
                existing.expires_at = datetime.utcnow() + timedelta(days=30)
            else:
                sub = models.Subscription(
                    subscriber_id=subscriber_id,
                    creator_id=creator_id,
                    stripe_subscription_id=session_data.get("subscription"),
                    status=models.SubscriptionStatus.active,
                    amount_paid=session_data.get("amount_total", 0) / 100,
                    expires_at=datetime.utcnow() + timedelta(days=30),
                )
                db.add(sub)
            db.commit()

    elif event["type"] in ("customer.subscription.deleted", "customer.subscription.paused"):
        stripe_sub_id = event["data"]["object"]["id"]
        sub = db.query(models.Subscription).filter(
            models.Subscription.stripe_subscription_id == stripe_sub_id
        ).first()
        if sub:
            sub.status = models.SubscriptionStatus.cancelled
            db.commit()

    return {"status": "ok"}


@router.get("/subscriptions/my")
def get_my_subscriptions(
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """List active subscriptions for the current user."""
    subs = db.query(models.Subscription).filter(
        models.Subscription.subscriber_id == current_user.id,
        models.Subscription.status == models.SubscriptionStatus.active,
    ).all()
    return [
        {
            "id": s.id,
            "creator_username": s.creator.username,
            "creator_display_name": s.creator.display_name,
            "status": s.status,
            "started_at": s.started_at,
            "expires_at": s.expires_at,
        }
        for s in subs
    ]


@router.get("/subscribers/me")
def get_my_subscribers(
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """List users subscribed to the current user's portfolio."""
    subs = db.query(models.Subscription).filter(
        models.Subscription.creator_id == current_user.id,
        models.Subscription.status == models.SubscriptionStatus.active,
    ).all()
    return {
        "subscriber_count": len(subs),
        "subscribers": [
            {
                "username": s.subscriber.username,
                "display_name": s.subscriber.display_name,
                "started_at": s.started_at,
            }
            for s in subs
        ],
    }
