"""
Portfolio management: CRUD for portfolios and holdings.
Computes returns, VaR, and risk metrics.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
import yfinance as yf
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from database import get_db
from auth import get_current_active_user, get_optional_user
import models

router = APIRouter(prefix="/api/portfolio", tags=["portfolio"])

# ── Schemas ──────────────────────────────────────────────────────────────────

class HoldingCreate(BaseModel):
    ticker: str
    name: Optional[str] = None
    quantity: float
    avg_cost: float
    currency: str = "USD"
    asset_class: str = "equity"
    notes: Optional[str] = None


class HoldingUpdate(BaseModel):
    quantity: Optional[float] = None
    avg_cost: Optional[float] = None
    notes: Optional[str] = None


class PortfolioCreate(BaseModel):
    name: str
    description: Optional[str] = None
    is_public: bool = True
    holdings_public: bool = False
    currency: str = "USD"


class PortfolioUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_public: Optional[bool] = None
    holdings_public: Optional[bool] = None


# ── Helpers ───────────────────────────────────────────────────────────────────

def compute_metrics(holdings: list[models.Holding]) -> dict:
    """Fetch current prices and compute return metrics + VaR."""
    tickers = [h.ticker for h in holdings]
    if not tickers:
        return {
            "total_cost": 0,
            "total_value": 0,
            "total_pnl": 0,
            "total_pnl_pct": 0,
            "holdings_detail": [],
        }

    prices = {}
    returns_series = {}
    for ticker in tickers:
        try:
            t = yf.Ticker(ticker)
            hist = t.history(period="1y")
            if not hist.empty:
                prices[ticker] = float(hist["Close"].iloc[-1])
                daily_returns = hist["Close"].pct_change().dropna()
                returns_series[ticker] = daily_returns
        except Exception:
            pass

    total_cost = 0.0
    total_value = 0.0
    holdings_detail = []
    weights = {}

    for h in holdings:
        cost = h.quantity * h.avg_cost
        price = prices.get(h.ticker)
        value = h.quantity * price if price else None
        pnl = value - cost if value is not None else None
        pnl_pct = (pnl / cost * 100) if (pnl is not None and cost > 0) else None

        total_cost += cost
        if value is not None:
            total_value += value

        holdings_detail.append({
            "id": h.id,
            "ticker": h.ticker,
            "name": h.name,
            "quantity": h.quantity,
            "avg_cost": h.avg_cost,
            "current_price": round(price, 4) if price else None,
            "cost_basis": round(cost, 2),
            "current_value": round(value, 2) if value is not None else None,
            "pnl": round(pnl, 2) if pnl is not None else None,
            "pnl_pct": round(pnl_pct, 2) if pnl_pct is not None else None,
            "weight": None,  # filled below
            "asset_class": h.asset_class,
            "currency": h.currency,
        })

    # Compute weights
    for d in holdings_detail:
        if d["current_value"] is not None and total_value > 0:
            d["weight"] = round(d["current_value"] / total_value * 100, 2)

    total_pnl = total_value - total_cost if total_value else None
    total_pnl_pct = (total_pnl / total_cost * 100) if (total_pnl is not None and total_cost > 0) else None

    # Portfolio VaR (Historical Simulation, 95% and 99%)
    portfolio_var_95 = None
    portfolio_var_99 = None
    portfolio_volatility = None

    if total_value > 0 and returns_series:
        # Build weighted returns
        combined = pd.DataFrame(returns_series).dropna(how="all")
        w = {
            d["ticker"]: (d["current_value"] or 0) / total_value
            for d in holdings_detail
        }
        cols = [c for c in combined.columns if c in w]
        if cols:
            combined = combined[cols].fillna(0)
            weights_arr = np.array([w.get(c, 0) for c in cols])
            port_returns = combined.values @ weights_arr
            portfolio_var_95 = round(float(np.percentile(port_returns, 5)) * total_value, 2)
            portfolio_var_99 = round(float(np.percentile(port_returns, 1)) * total_value, 2)
            portfolio_volatility = round(float(port_returns.std() * np.sqrt(252)) * 100, 2)

    return {
        "total_cost": round(total_cost, 2),
        "total_value": round(total_value, 2),
        "total_pnl": round(total_pnl, 2) if total_pnl is not None else None,
        "total_pnl_pct": round(total_pnl_pct, 2) if total_pnl_pct is not None else None,
        "var_95": portfolio_var_95,
        "var_99": portfolio_var_99,
        "annualized_volatility_pct": portfolio_volatility,
        "holdings_detail": holdings_detail,
    }


# ── Portfolio CRUD ─────────────────────────────────────────────────────────────

@router.get("")
def list_my_portfolios(
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    portfolios = db.query(models.Portfolio).filter(
        models.Portfolio.user_id == current_user.id
    ).all()
    return [
        {
            "id": p.id,
            "name": p.name,
            "description": p.description,
            "is_public": p.is_public,
            "holdings_public": p.holdings_public,
            "currency": p.currency,
            "holding_count": len(p.holdings),
            "created_at": p.created_at,
        }
        for p in portfolios
    ]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_portfolio(
    data: PortfolioCreate,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    portfolio = models.Portfolio(
        user_id=current_user.id,
        **data.model_dump(),
    )
    db.add(portfolio)
    db.commit()
    db.refresh(portfolio)
    return {"id": portfolio.id, "name": portfolio.name}


@router.get("/{portfolio_id}")
def get_portfolio(
    portfolio_id: int,
    current_user: Optional[models.User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    portfolio = db.query(models.Portfolio).filter(models.Portfolio.id == portfolio_id).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    is_owner = current_user and current_user.id == portfolio.user_id
    if not portfolio.is_public and not is_owner:
        raise HTTPException(status_code=403, detail="This portfolio is private")

    # Check if requester has paid subscription for holdings
    has_subscription = False
    if current_user and not is_owner:
        sub = db.query(models.Subscription).filter(
            models.Subscription.subscriber_id == current_user.id,
            models.Subscription.creator_id == portfolio.user_id,
            models.Subscription.status == models.SubscriptionStatus.active,
        ).first()
        has_subscription = sub is not None

    show_holdings = is_owner or (portfolio.holdings_public) or has_subscription

    metrics = compute_metrics(portfolio.holdings) if show_holdings else None

    return {
        "id": portfolio.id,
        "name": portfolio.name,
        "description": portfolio.description,
        "owner_username": portfolio.owner.username,
        "owner_display_name": portfolio.owner.display_name,
        "is_public": portfolio.is_public,
        "holdings_public": portfolio.holdings_public,
        "currency": portfolio.currency,
        "holdings_visible": show_holdings,
        "metrics": metrics,
        "created_at": portfolio.created_at,
    }


@router.patch("/{portfolio_id}")
def update_portfolio(
    portfolio_id: int,
    data: PortfolioUpdate,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    portfolio = db.query(models.Portfolio).filter(
        models.Portfolio.id == portfolio_id,
        models.Portfolio.user_id == current_user.id,
    ).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(portfolio, field, value)
    db.commit()
    db.refresh(portfolio)
    return {"id": portfolio.id, "name": portfolio.name}


@router.delete("/{portfolio_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_portfolio(
    portfolio_id: int,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    portfolio = db.query(models.Portfolio).filter(
        models.Portfolio.id == portfolio_id,
        models.Portfolio.user_id == current_user.id,
    ).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    db.delete(portfolio)
    db.commit()


# ── Holdings CRUD ─────────────────────────────────────────────────────────────

@router.post("/{portfolio_id}/holdings", status_code=status.HTTP_201_CREATED)
def add_holding(
    portfolio_id: int,
    data: HoldingCreate,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    portfolio = db.query(models.Portfolio).filter(
        models.Portfolio.id == portfolio_id,
        models.Portfolio.user_id == current_user.id,
    ).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    # Try to auto-fill name from yfinance
    name = data.name
    if not name:
        try:
            info = yf.Ticker(data.ticker).info
            name = info.get("longName") or info.get("shortName") or data.ticker
        except Exception:
            name = data.ticker

    holding = models.Holding(portfolio_id=portfolio_id, name=name, **data.model_dump(exclude={"name"}))
    holding.name = name
    db.add(holding)
    db.commit()
    db.refresh(holding)
    return {"id": holding.id, "ticker": holding.ticker}


@router.patch("/{portfolio_id}/holdings/{holding_id}")
def update_holding(
    portfolio_id: int,
    holding_id: int,
    data: HoldingUpdate,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    holding = db.query(models.Holding).join(models.Portfolio).filter(
        models.Holding.id == holding_id,
        models.Holding.portfolio_id == portfolio_id,
        models.Portfolio.user_id == current_user.id,
    ).first()
    if not holding:
        raise HTTPException(status_code=404, detail="Holding not found")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(holding, field, value)
    db.commit()
    db.refresh(holding)
    return {"id": holding.id}


@router.delete("/{portfolio_id}/holdings/{holding_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_holding(
    portfolio_id: int,
    holding_id: int,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    holding = db.query(models.Holding).join(models.Portfolio).filter(
        models.Holding.id == holding_id,
        models.Holding.portfolio_id == portfolio_id,
        models.Portfolio.user_id == current_user.id,
    ).first()
    if not holding:
        raise HTTPException(status_code=404, detail="Holding not found")
    db.delete(holding)
    db.commit()


# ── Watchlist ─────────────────────────────────────────────────────────────────

@router.get("/watchlist/me")
def get_watchlist(
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    items = db.query(models.WatchlistItem).filter(
        models.WatchlistItem.user_id == current_user.id
    ).all()
    return [{"id": i.id, "ticker": i.ticker, "name": i.name} for i in items]


@router.post("/watchlist/me")
def add_to_watchlist(
    ticker: str,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    existing = db.query(models.WatchlistItem).filter(
        models.WatchlistItem.user_id == current_user.id,
        models.WatchlistItem.ticker == ticker.upper(),
    ).first()
    if existing:
        return {"id": existing.id, "ticker": existing.ticker}

    name = ticker.upper()
    try:
        info = yf.Ticker(ticker).info
        name = info.get("longName") or info.get("shortName") or ticker.upper()
    except Exception:
        pass

    item = models.WatchlistItem(user_id=current_user.id, ticker=ticker.upper(), name=name)
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"id": item.id, "ticker": item.ticker}


@router.delete("/watchlist/me/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_from_watchlist(
    item_id: int,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    item = db.query(models.WatchlistItem).filter(
        models.WatchlistItem.id == item_id,
        models.WatchlistItem.user_id == current_user.id,
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Watchlist item not found")
    db.delete(item)
    db.commit()
