"""
Financial news from free RSS feeds.
No API key required.
"""
from fastapi import APIRouter, Query
from typing import Optional
import feedparser
import httpx
from datetime import datetime
import asyncio

router = APIRouter(prefix="/api/news", tags=["news"])

# Free RSS feeds — no API key needed
RSS_FEEDS = {
    "reuters_markets": {
        "url": "https://feeds.reuters.com/reuters/businessNews",
        "source": "Reuters",
        "category": "markets",
    },
    "ft_markets": {
        "url": "https://www.ft.com/rss/home/uk",
        "source": "Financial Times",
        "category": "markets",
    },
    "wsj_markets": {
        "url": "https://feeds.a.dj.com/rss/RSSMarketsMain.xml",
        "source": "Wall Street Journal",
        "category": "markets",
    },
    "cnbc_finance": {
        "url": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664",
        "source": "CNBC",
        "category": "finance",
    },
    "cnbc_world": {
        "url": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114",
        "source": "CNBC",
        "category": "world",
    },
    "seeking_alpha": {
        "url": "https://seekingalpha.com/feed.xml",
        "source": "Seeking Alpha",
        "category": "stocks",
    },
    "marketwatch": {
        "url": "https://feeds.marketwatch.com/marketwatch/topstories/",
        "source": "MarketWatch",
        "category": "markets",
    },
    "bloomberg_markets": {
        "url": "https://feeds.bloomberg.com/markets/news.rss",
        "source": "Bloomberg",
        "category": "markets",
    },
    "yahoo_finance": {
        "url": "https://finance.yahoo.com/news/rssindex",
        "source": "Yahoo Finance",
        "category": "finance",
    },
    "economist": {
        "url": "https://www.economist.com/finance-and-economics/rss.xml",
        "source": "The Economist",
        "category": "economics",
    },
}

HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; FinDashboard/1.0)"
}


def parse_feed(feed_key: str, max_items: int = 10) -> list[dict]:
    feed_info = RSS_FEEDS[feed_key]
    try:
        feed = feedparser.parse(feed_info["url"])
        items = []
        for entry in feed.entries[:max_items]:
            published = None
            if hasattr(entry, "published_parsed") and entry.published_parsed:
                try:
                    published = datetime(*entry.published_parsed[:6]).isoformat()
                except Exception:
                    published = None

            summary = getattr(entry, "summary", None)
            if summary:
                # Strip HTML tags simply
                import re
                summary = re.sub(r"<[^>]+>", "", summary)[:300]

            items.append({
                "id": getattr(entry, "id", entry.link),
                "title": getattr(entry, "title", ""),
                "summary": summary,
                "url": getattr(entry, "link", ""),
                "published": published,
                "source": feed_info["source"],
                "category": feed_info["category"],
            })
        return items
    except Exception as e:
        return []


@router.get("")
def get_news(
    category: Optional[str] = Query(default=None),
    limit: int = Query(default=50, le=200),
):
    all_items = []
    for key, info in RSS_FEEDS.items():
        if category and info["category"] != category:
            continue
        items = parse_feed(key, max_items=10)
        all_items.extend(items)

    # Sort by published date descending
    def sort_key(item):
        return item.get("published") or ""

    all_items.sort(key=sort_key, reverse=True)
    return {"articles": all_items[:limit], "total": len(all_items)}


@router.get("/categories")
def get_categories():
    cats = list(set(v["category"] for v in RSS_FEEDS.values()))
    return sorted(cats)


@router.get("/sources")
def get_sources():
    sources = list(set(v["source"] for v in RSS_FEEDS.values()))
    return sorted(sources)
