import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL || "";

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// Attach JWT token from localStorage
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-logout on 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data) => api.post("/api/auth/register", data).then((r) => r.data),
  login: (username, password) =>
    api.post("/api/auth/login", new URLSearchParams({ username, password }), {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    }).then((r) => r.data),
  me: () => api.get("/api/auth/me").then((r) => r.data),
  updateMe: (data) => api.patch("/api/auth/me", data).then((r) => r.data),
};

// ── Treasury ──────────────────────────────────────────────────────────────────
export const treasuryApi = {
  countries: () => api.get("/api/treasury/countries").then((r) => r.data),
  curve: (country) => api.get(`/api/treasury/curve/${country}`).then((r) => r.data),
  allCurves: () => api.get("/api/treasury/all-curves").then((r) => r.data),
  history: (country, maturity, period) =>
    api.get(`/api/treasury/history/${country}/${maturity}`, { params: { period } }).then((r) => r.data),
};

// ── News ──────────────────────────────────────────────────────────────────────
export const newsApi = {
  getNews: (params) => api.get("/api/news", { params }).then((r) => r.data),
  categories: () => api.get("/api/news/categories").then((r) => r.data),
};

// ── Stocks ────────────────────────────────────────────────────────────────────
export const stocksApi = {
  popular: () => api.get("/api/stocks/popular").then((r) => r.data),
  search: (q) => api.get("/api/stocks/search", { params: { q } }).then((r) => r.data),
  quote: (ticker) => api.get(`/api/stocks/quote/${ticker}`).then((r) => r.data),
  history: (ticker, period, interval) =>
    api.get(`/api/stocks/history/${ticker}`, { params: { period, interval } }).then((r) => r.data),
  info: (ticker) => api.get(`/api/stocks/info/${ticker}`).then((r) => r.data),
};

// ── Portfolio ─────────────────────────────────────────────────────────────────
export const portfolioApi = {
  list: () => api.get("/api/portfolio").then((r) => r.data),
  create: (data) => api.post("/api/portfolio", data).then((r) => r.data),
  get: (id) => api.get(`/api/portfolio/${id}`).then((r) => r.data),
  update: (id, data) => api.patch(`/api/portfolio/${id}`, data).then((r) => r.data),
  delete: (id) => api.delete(`/api/portfolio/${id}`),
  addHolding: (portfolioId, data) =>
    api.post(`/api/portfolio/${portfolioId}/holdings`, data).then((r) => r.data),
  updateHolding: (portfolioId, holdingId, data) =>
    api.patch(`/api/portfolio/${portfolioId}/holdings/${holdingId}`, data).then((r) => r.data),
  deleteHolding: (portfolioId, holdingId) =>
    api.delete(`/api/portfolio/${portfolioId}/holdings/${holdingId}`),
  watchlist: () => api.get("/api/portfolio/watchlist/me").then((r) => r.data),
  addWatchlist: (ticker) =>
    api.post("/api/portfolio/watchlist/me", null, { params: { ticker } }).then((r) => r.data),
  removeWatchlist: (id) => api.delete(`/api/portfolio/watchlist/me/${id}`),
};

// ── Users ─────────────────────────────────────────────────────────────────────
export const usersApi = {
  list: (params) => api.get("/api/users", { params }).then((r) => r.data),
  profile: (username) => api.get(`/api/users/${username}`).then((r) => r.data),
};

// ── Payments ──────────────────────────────────────────────────────────────────
export const paymentsApi = {
  config: () => api.get("/api/payments/config").then((r) => r.data),
  subscribe: (creatorUsername) =>
    api.post(`/api/payments/subscribe/${creatorUsername}`).then((r) => r.data),
  mySubscriptions: () => api.get("/api/payments/subscriptions/my").then((r) => r.data),
  mySubscribers: () => api.get("/api/payments/subscribers/me").then((r) => r.data),
};
