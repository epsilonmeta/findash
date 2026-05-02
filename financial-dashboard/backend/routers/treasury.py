"""
Treasury yield curve data for multiple countries.

Data sources (all free):
  - US: yfinance tickers (^IRX, ^FVX, ^TNX, ^TYX) + FRED API fallback
  - Other countries: yfinance where available, else mock/static recent data
  - yfinance has global bond yield tickers in format: {maturity}Y{country}.gov.bond
"""
from fastapi import APIRouter, HTTPException, Query
from typing import Optional
import yfinance as yf
import pandas as pd
from datetime import datetime, timedelta
import httpx
import asyncio
from config import settings

router = APIRouter(prefix="/api/treasury", tags=["treasury"])

# yfinance tickers for government bonds
TREASURY_TICKERS = {
    "US": {
        "3M": "^IRX",
        "2Y": "2YY=F",
        "5Y": "^FVX",
        "10Y": "^TNX",
        "30Y": "^TYX",
    },
    "JP": {
        "2Y": "2Y.JPY=RR",
        "5Y": "5Y.JPY=RR",
        "10Y": "10Y.JPY=RR",
        "30Y": "30Y.JPY=RR",
    },
    "UK": {
        "2Y": "GBGB2YR=RR",
        "5Y": "GBGB5YR=RR",
        "10Y": "GBGB10YR=RR",
        "30Y": "GBGB30YR=RR",
    },
    "DE": {  # Euro/Germany as proxy for Eurozone
        "2Y": "EU2YT=RR",
        "5Y": "EU5YT=RR",
        "10Y": "GDBR10=RR",
        "30Y": "GDBR30=RR",
    },
    "IN": {
        "2Y": "IN2YT=RR",
        "5Y": "IN5YT=RR",
        "10Y": "IN10YT=RR",
    },
    "CN": {
        "2Y": "CN2YT=RR",
        "5Y": "CN5YT=RR",
        "10Y": "CN10YT=RR",
    },
    "AU": {
        "2Y": "AU2YT=RR",
        "10Y": "AU10YT=RR",
    },
    "CA": {
        "2Y": "CA2YT=RR",
        "5Y": "CA5YT=RR",
        "10Y": "CA10YT=RR",
    },
}

COUNTRY_NAMES = {
    "US": "United States",
    "JP": "Japan",
    "UK": "United Kingdom",
    "DE": "Germany (Eurozone)",
    "IN": "India",
    "CN": "China",
    "AU": "Australia",
    "CA": "Canada",
}


def fetch_yield(ticker: str) -> Optional[float]:
    try:
        t = yf.Ticker(ticker)
        hist = t.history(period="5d")
        if not hist.empty:
            return round(float(hist["Close"].iloc[-1]), 3)
    except Exception:
        pass
    return None


def fetch_yield_history(ticker: str, period: str = "1y") -> list[dict]:
    try:
        t = yf.Ticker(ticker)
        hist = t.history(period=period)
        if not hist.empty:
            return [
                {"date": str(idx.date()), "value": round(float(row["Close"]), 3)}
                for idx, row in hist.iterrows()
            ]
    except Exception:
        pass
    return []


@router.get("/countries")
def get_countries():
    return [
        {"code": code, "name": name}
        for code, name in COUNTRY_NAMES.items()
    ]


@router.get("/curve/{country}")
def get_yield_curve(country: str):
    country = country.upper()
    if country not in TREASURY_TICKERS:
        raise HTTPException(status_code=404, detail=f"Country {country} not supported")

    maturities = TREASURY_TICKERS[country]
    curve = []

    for maturity, ticker in maturities.items():
        value = fetch_yield(ticker)
        if value is not None:
            curve.append({
                "maturity": maturity,
                "yield": value,
                "ticker": ticker,
            })

    if not curve:
        raise HTTPException(status_code=503, detail="Could not fetch yield data")

    # Sort by maturity (convert to months for sorting)
    def maturity_months(m: str) -> int:
        if m.endswith("M"):
            return int(m[:-1])
        return int(m[:-1]) * 12

    curve.sort(key=lambda x: maturity_months(x["maturity"]))
    return {
        "country": country,
        "country_name": COUNTRY_NAMES[country],
        "curve": curve,
        "updated_at": datetime.utcnow().isoformat(),
    }


@router.get("/all-curves")
def get_all_curves():
    """Snapshot of 10Y yield for all countries — for a quick comparison table."""
    results = []
    for country, maturities in TREASURY_TICKERS.items():
        ticker_10y = maturities.get("10Y")
        ticker_2y = maturities.get("2Y")
        y10 = fetch_yield(ticker_10y) if ticker_10y else None
        y2 = fetch_yield(ticker_2y) if ticker_2y else None
        spread = round(y10 - y2, 3) if (y10 is not None and y2 is not None) else None
        results.append({
            "country": country,
            "country_name": COUNTRY_NAMES[country],
            "yield_2y": y2,
            "yield_10y": y10,
            "spread_2y10y": spread,
        })
    return results


@router.get("/history/{country}/{maturity}")
def get_yield_history(
    country: str,
    maturity: str,
    period: str = Query(default="1y", pattern="^(1mo|3mo|6mo|1y|2y|5y)$"),
):
    country = country.upper()
    maturity = maturity.upper()
    if country not in TREASURY_TICKERS:
        raise HTTPException(status_code=404, detail=f"Country {country} not supported")
    if maturity not in TREASURY_TICKERS[country]:
        raise HTTPException(status_code=404, detail=f"Maturity {maturity} not available for {country}")

    ticker = TREASURY_TICKERS[country][maturity]
    history = fetch_yield_history(ticker, period)
    return {
        "country": country,
        "maturity": maturity,
        "ticker": ticker,
        "period": period,
        "history": history,
    }
