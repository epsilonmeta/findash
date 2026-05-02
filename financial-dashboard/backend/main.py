from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import Base, engine
from config import settings
from routers import auth, treasury, news, stocks, portfolio, users, payments

# Create all DB tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Financial Dashboard API",
    description="Backend for the personal finance & portfolio dashboard",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(treasury.router)
app.include_router(news.router)
app.include_router(stocks.router)
app.include_router(portfolio.router)
app.include_router(users.router)
app.include_router(payments.router)


@app.get("/")
def root():
    return {"status": "ok", "message": "Financial Dashboard API"}


@app.get("/health")
def health():
    return {"status": "healthy"}
