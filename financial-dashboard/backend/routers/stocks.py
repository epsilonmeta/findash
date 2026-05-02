"""
Stock data via yfinance (free, no API key).
"""
from fastapi import APIRouter, HTTPException, Query
from typing import Optional
import yfinance as yf
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

router = APIRouter(prefix="/api/stocks", tags=["stocks"])

# Popular tickers for the dropdown
POPULAR_TICKERS = [
    # US Large Caps
    {"ticker": "AAPL", "name": "Apple Inc.", "exchange": "NASDAQ"},
    {"ticker": "MSFT", "name": "Microsoft Corp.", "exchange": "NASDAQ"},
    {"ticker": "GOOGL", "name": "Alphabet Inc.", "exchange": "NASDAQ"},
    {"ticker": "AMZN", "name": "Amazon.com Inc.", "exchange": "NASDAQ"},
    {"ticker": "NVDA", "name": "NVIDIA Corp.", "exchange": "NASDAQ"},
    {"ticker": "META", "name": "Meta Platforms", "exchange": "NASDAQ"},
    {"ticker": "TSLA", "name": "Tesla Inc.", "exchange": "NASDAQ"},
    {"ticker": "BRK-B", "name": "Berkshire Hathaway B", "exchange": "NYSE"},
    {"ticker": "JPM", "name": "JPMorgan Chase", "exchange": "NYSE"},
    {"ticker": "V", "name": "Visa Inc.", "exchange": "NYSE"},
    {"ticker": "JNJ", "name": "Johnson & Johnson", "exchange": "NYSE"},
    {"ticker": "XOM", "name": "Exxon Mobil", "exchange": "NYSE"},
    {"ticker": "BAC", "name": "Bank of America", "exchange": "NYSE"},
    {"ticker": "WMT", "name": "Walmart Inc.", "exchange": "NYSE"},
    {"ticker": "UNH", "name": "UnitedHealth Group", "exchange": "NYSE"},
    # ETFs
    {"ticker": "SPY", "name": "SPDR S&P 500 ETF", "exchange": "NYSE"},
    {"ticker": "QQQ", "name": "Invesco QQQ Trust", "exchange": "NASDAQ"},
    {"ticker": "VTI", "name": "Vanguard Total Market ETF", "exchange": "NYSE"},
    {"ticker": "GLD", "name": "SPDR Gold Shares", "exchange": "NYSE"},
    {"ticker": "AGG", "name": "iShares Core US Agg Bond ETF", "exchange": "NYSE"},
    # India
    {"ticker": "RELIANCE.NS", "name": "Reliance Industries", "exchange": "NSE"},
    {"ticker": "TCS.NS", "name": "Tata Consultancy Services", "exchange": "NSE"},
    {"ticker": "INFY.NS", "name": "Infosys Ltd.", "exchange": "NSE"},
    {"ticker": "HDFCBANK.NS", "name": "HDFC Bank", "exchange": "NSE"},
    {"ticker": "ICICIBANK.NS", "name": "ICICI Bank", "exchange": "NSE"},
    {"ticker": "WIPRO.NS", "name": "Wipro Ltd.", "exchange": "NSE"},
    # UK
    {"ticker": "BP.L", "name": "BP plc", "exchange": "LSE"},
    {"ticker": "SHEL.L", "name": "Shell plc", "exchange": "LSE"},
    {"ticker": "HSBA.L", "name": "HSBC Holdings", "exchange": "LSE"},
    # Japan
    {"ticker": "7203.T", "name": "Toyota Motor", "exchange": "TSE"},
    {"ticker": "6758.T", "name": "Sony Group", "exchange": "TSE"},
    # Crypto (via yfinance)
    {"ticker": "BTC-USD", "name": "Bitcoin", "exchange": "CRYPTO"},
    {"ticker": "ETH-USD", "name": "Ethereum", "exchange": "CRYPTO"},
]


@router.get("/popular")
def get_popular_tickers():
    return POPULAR_TICKERS


@router.get("/search")
def search_tickers(q: str = Query(..., min_length=1)):
    """Search tickers by name or symbol."""
    q_lower = q.lower()
    results = [
        t for t in POPULAR_TICKERS
        if q_lower in t["ticker"].lower() or q_lower in t["name"].lower()
    ]
    # Also try yfinance search
    try:
        ticker = yf.Ticker(q.upper())
        info = ticker.fast_info
        if hasattr(info, "last_price") and info.last_price:
            found = {"ticker": q.upper(), "name": getattr(ticker.info, "longName", q.upper()), "exchange": ""}
            if found not in results:
                results.insert(0, found)
    except Exception:
        pass
    return results[:20]


@router.get("/quote/{ticker}")
def get_quote(ticker: str):
    try:
        t = yf.Ticker(ticker)
        info = t.fast_info
        hist = t.history(period="2d")

        price = float(info.last_price) if hasattr(info, "last_price") else None
        prev_close = float(hist["Close"].iloc[-2]) if len(hist) >= 2 else None

        change = round(price - prev_close, 4) if (price and prev_close) else None
        change_pct = round((change / prev_close) * 100, 2) if (change and prev_close) else None

        return {
            "ticker": ticker.upper(),
            "price": round(price, 4) if price else None,
            "change": change,
            "change_pct": change_pct,
            "volume": getattr(info, "three_month_average_volume", None),
            "market_cap": getattr(info, "market_cap", None),
            "currency": getattr(info, "currency", "USD"),
            "updated_at": datetime.utcnow().isoformat(),
        }
    except Exception as e:
        raise HTTPException(status_code=404, detail=f"Could not fetch quote for {ticker}: {str(e)}")


@router.get("/history/{ticker}")
def get_history(
    ticker: str,
    period: str = Query(default="1y", pattern="^(1d|5d|1mo|3mo|6mo|1y|2y|5y|10y|ytd|max)$"),
    interval: str = Query(default="1d", pattern="^(1m|2m|5m|15m|30m|60m|90m|1h|1d|5d|1wk|1mo|3mo)$"),
):
    try:
        t = yf.Ticker(ticker)
        hist = t.history(period=period, interval=interval)
        if hist.empty:
            raise HTTPException(status_code=404, detail=f"No data for {ticker}")

        data = []
        for idx, row in hist.iterrows():
            data.append({
                "date": idx.isoformat(),
                "open": round(float(row["Open"]), 4),
                "high": round(float(row["High"]), 4),
                "low": round(float(row["Low"]), 4),
                "close": round(float(row["Close"]), 4),
                "volume": int(row["Volume"]) if not pd.isna(row["Volume"]) else 0,
            })

        return {"ticker": ticker.upper(), "period": period, "interval": interval, "data": data}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/info/{ticker}")
def get_info(ticker: str):
    try:
        t = yf.Ticker(ticker)
        info = t.info
        return {
            "ticker": ticker.upper(),
            "name": info.get("longName", info.get("shortName", ticker)),
            "sector": info.get("sector"),
            "industry": info.get("industry"),
            "country": info.get("country"),
            "currency": info.get("currency", "USD"),
            "exchange": info.get("exchange"),
            "description": info.get("longBusinessSummary", "")[:500] if info.get("longBusinessSummary") else None,
            "website": info.get("website"),
            "employees": info.get("fullTimeEmployees"),
            "pe_ratio": info.get("trailingPE"),
            "pb_ratio": info.get("priceToBook"),
            "dividend_yield": info.get("dividendYield"),
            "52w_high": info.get("fiftyTwoWeekHigh"),
            "52w_low": info.get("fiftyTwoWeekLow"),
        }
    except Exception as e:
        raise HTTPException(status_code=404, detail=str(e))
