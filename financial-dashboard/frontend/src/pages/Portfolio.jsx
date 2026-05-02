import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";
import { portfolioApi, stocksApi } from "../api";
import { useAuthStore } from "../store/auth";
import { Plus, Trash2, Edit3, TrendingUp, TrendingDown, ShieldAlert, Lock } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";

const ASSET_COLORS = [
  "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6",
  "#f97316", "#06b6d4", "#ec4899", "#14b8a6",
];

function RiskCard({ label, value, sub, color = "blue" }) {
  const colors = {
    blue: "border-blue-500/30 bg-blue-500/10 text-blue-400",
    red: "border-red-500/30 bg-red-500/10 text-red-400",
    green: "border-green-500/30 bg-green-500/10 text-green-400",
    amber: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  };
  return (
    <div className={`card border ${colors[color]} text-center`}>
      <div className="text-xs text-slate-400 mb-1">{label}</div>
      <div className="text-2xl font-bold font-mono">{value ?? "—"}</div>
      {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}

function AddHoldingModal({ portfolioId, onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ ticker: "", quantity: "", avg_cost: "", currency: "USD", asset_class: "equity" });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await portfolioApi.addHolding(portfolioId, {
        ...form,
        ticker: form.ticker.toUpperCase(),
        quantity: parseFloat(form.quantity),
        avg_cost: parseFloat(form.avg_cost),
      });
      toast.success("Holding added");
      qc.invalidateQueries({ queryKey: ["portfolio", portfolioId] });
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to add holding");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="card w-full max-w-md">
        <h3 className="font-semibold text-lg mb-4">Add Holding</h3>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400">Ticker *</label>
              <input name="ticker" value={form.ticker} onChange={handleChange} className="input mt-1" placeholder="AAPL" required />
            </div>
            <div>
              <label className="text-xs text-slate-400">Asset Class</label>
              <select name="asset_class" value={form.asset_class} onChange={handleChange} className="input mt-1">
                {["equity", "etf", "bond", "crypto", "commodity", "reit", "other"].map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400">Quantity *</label>
              <input name="quantity" type="number" step="any" min="0" value={form.quantity} onChange={handleChange} className="input mt-1" placeholder="100" required />
            </div>
            <div>
              <label className="text-xs text-slate-400">Avg Cost (per share) *</label>
              <input name="avg_cost" type="number" step="any" min="0" value={form.avg_cost} onChange={handleChange} className="input mt-1" placeholder="150.00" required />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400">Currency</label>
            <select name="currency" value={form.currency} onChange={handleChange} className="input mt-1">
              {["USD", "EUR", "GBP", "JPY", "INR", "AUD", "CAD", "CHF"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancel</button>
            <button type="submit" className="btn-primary flex-1" disabled={loading}>
              {loading ? "Adding…" : "Add Holding"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PortfolioPage() {
  const { isAuthenticated, user } = useAuthStore();
  const qc = useQueryClient();
  const [selectedPortfolioId, setSelectedPortfolioId] = useState(null);
  const [showAddHolding, setShowAddHolding] = useState(false);

  const { data: portfolios, isLoading: portfoliosLoading } = useQuery({
    queryKey: ["portfolios"],
    queryFn: portfolioApi.list,
    enabled: isAuthenticated,
  });

  const activePortfolioId = selectedPortfolioId || portfolios?.[0]?.id;

  const { data: portfolio, isLoading: portfolioLoading } = useQuery({
    queryKey: ["portfolio", activePortfolioId],
    queryFn: () => portfolioApi.get(activePortfolioId),
    enabled: !!activePortfolioId,
    staleTime: 1000 * 60 * 2,
  });

  const deleteHolding = useMutation({
    mutationFn: ({ portfolioId, holdingId }) => portfolioApi.deleteHolding(portfolioId, holdingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portfolio", activePortfolioId] });
      toast.success("Holding removed");
    },
  });

  const createPortfolio = useMutation({
    mutationFn: () => portfolioApi.create({ name: "New Portfolio", is_public: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portfolios"] });
      toast.success("Portfolio created");
    },
  });

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <ShieldAlert className="w-12 h-12 text-slate-500 mb-4" />
        <h2 className="text-xl font-semibold mb-2">Sign in to manage your portfolio</h2>
        <p className="text-slate-400 mb-6">Track your holdings, returns, and risk metrics.</p>
        <Link to="/login" className="btn-primary">Sign In</Link>
      </div>
    );
  }

  const metrics = portfolio?.metrics;
  const holdings = metrics?.holdings_detail || [];

  // Pie chart data
  const pieData = holdings
    .filter((h) => h.current_value)
    .map((h, i) => ({
      name: h.ticker,
      value: h.current_value,
      color: ASSET_COLORS[i % ASSET_COLORS.length],
    }));

  // PnL bar data
  const pnlData = holdings
    .filter((h) => h.pnl !== null)
    .map((h) => ({
      ticker: h.ticker,
      pnl: h.pnl,
      pnl_pct: h.pnl_pct,
    }));

  return (
    <div className="max-w-7xl space-y-6">
      {/* Portfolio selector */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {(portfolios || []).map((p) => (
            <button
              key={p.id}
              onClick={() => setSelectedPortfolioId(p.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                activePortfolioId === p.id
                  ? "bg-brand-600 border-transparent text-white"
                  : "border-surface-border text-slate-400 hover:text-white"
              }`}
            >
              {p.name}
            </button>
          ))}
          <button
            onClick={() => createPortfolio.mutate()}
            className="btn-ghost p-2"
            title="Add portfolio"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        {activePortfolioId && (
          <button
            onClick={() => setShowAddHolding(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Holding
          </button>
        )}
      </div>

      {portfolioLoading ? (
        <div className="text-slate-400">Loading portfolio…</div>
      ) : metrics ? (
        <>
          {/* Summary metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <RiskCard
              label="Total Value"
              value={`$${metrics.total_value?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              color="blue"
            />
            <RiskCard
              label="Total P&L"
              value={`${metrics.total_pnl >= 0 ? "+" : ""}$${metrics.total_pnl?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              sub={`${metrics.total_pnl_pct >= 0 ? "+" : ""}${metrics.total_pnl_pct?.toFixed(2)}%`}
              color={metrics.total_pnl >= 0 ? "green" : "red"}
            />
            <RiskCard
              label="VaR (95%, 1-day)"
              value={metrics.var_95 ? `$${Math.abs(metrics.var_95).toLocaleString()}` : null}
              sub="Historical simulation"
              color="amber"
            />
            <RiskCard
              label="Ann. Volatility"
              value={metrics.annualized_volatility_pct ? `${metrics.annualized_volatility_pct}%` : null}
              color="amber"
            />
          </div>

          {/* Charts row */}
          {holdings.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Allocation pie */}
              <div className="card">
                <h3 className="font-semibold mb-4">Allocation</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={95}
                      dataKey="value"
                      nameKey="name"
                      paddingAngle={2}
                    >
                      {pieData.map((entry, i) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                      formatter={(v) => [`$${v.toLocaleString()}`, "Value"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap gap-2 mt-2 justify-center">
                  {pieData.map((d) => (
                    <div key={d.name} className="flex items-center gap-1.5 text-xs">
                      <span className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                      <span className="text-slate-300">{d.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* P&L bar */}
              <div className="card">
                <h3 className="font-semibold mb-4">P&L by Position</h3>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={pnlData} margin={{ left: 5, right: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="ticker" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                      formatter={(v) => [`$${v.toLocaleString()}`, "P&L"]}
                    />
                    <Bar
                      dataKey="pnl"
                      radius={[4, 4, 0, 0]}
                      fill="#3b82f6"
                      shape={({ x, y, width, height, payload }) => (
                        <rect
                          x={x}
                          y={payload.pnl >= 0 ? y : y + height}
                          width={width}
                          height={Math.abs(height)}
                          fill={payload.pnl >= 0 ? "#10b981" : "#ef4444"}
                          rx={3}
                        />
                      )}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Holdings table */}
          <div className="card overflow-x-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Holdings</h3>
              <div className="flex items-center gap-2">
                {portfolio?.holdings_public ? (
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    Public holdings
                  </span>
                ) : (
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Holdings private (subscribers only)
                  </span>
                )}
              </div>
            </div>
            {holdings.length === 0 ? (
              <div className="text-slate-500 text-center py-8">
                No holdings yet. Click "Add Holding" to get started.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-border text-slate-400 text-left">
                    <th className="pb-2 font-medium">Ticker</th>
                    <th className="pb-2 font-medium text-right">Qty</th>
                    <th className="pb-2 font-medium text-right">Avg Cost</th>
                    <th className="pb-2 font-medium text-right">Price</th>
                    <th className="pb-2 font-medium text-right">Value</th>
                    <th className="pb-2 font-medium text-right">P&L</th>
                    <th className="pb-2 font-medium text-right">P&L %</th>
                    <th className="pb-2 font-medium text-right">Weight</th>
                    <th className="pb-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {holdings.map((h) => (
                    <tr key={h.id} className="border-b border-surface-border/40 hover:bg-slate-700/10">
                      <td className="py-2.5">
                        <div className="font-mono font-semibold">{h.ticker}</div>
                        {h.name && <div className="text-xs text-slate-500 truncate max-w-[120px]">{h.name}</div>}
                      </td>
                      <td className="py-2.5 text-right font-mono">{h.quantity}</td>
                      <td className="py-2.5 text-right font-mono">{h.avg_cost?.toFixed(2)}</td>
                      <td className="py-2.5 text-right font-mono">{h.current_price?.toFixed(2) ?? "—"}</td>
                      <td className="py-2.5 text-right font-mono">${h.current_value?.toLocaleString() ?? "—"}</td>
                      <td className="py-2.5 text-right">
                        {h.pnl != null ? (
                          <span className={h.pnl >= 0 ? "badge-green" : "badge-red"}>
                            {h.pnl >= 0 ? "+" : ""}${h.pnl.toLocaleString()}
                          </span>
                        ) : "—"}
                      </td>
                      <td className="py-2.5 text-right">
                        {h.pnl_pct != null ? (
                          <span className={h.pnl_pct >= 0 ? "text-emerald-400" : "text-red-400"}>
                            {h.pnl_pct >= 0 ? "+" : ""}{h.pnl_pct?.toFixed(2)}%
                          </span>
                        ) : "—"}
                      </td>
                      <td className="py-2.5 text-right text-slate-400">{h.weight?.toFixed(1)}%</td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => deleteHolding.mutate({ portfolioId: activePortfolioId, holdingId: h.id })}
                          className="p-1.5 text-slate-600 hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        <div className="text-slate-500">No portfolio data.</div>
      )}

      {showAddHolding && activePortfolioId && (
        <AddHoldingModal
          portfolioId={activePortfolioId}
          onClose={() => setShowAddHolding(false)}
        />
      )}
    </div>
  );
}
