import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { usersApi, portfolioApi, paymentsApi } from "../api";
import { useAuthStore } from "../store/auth";
import { Users, Lock, TrendingUp, ExternalLink, Search, CreditCard } from "lucide-react";
import { Link, useParams, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

function UserCard({ user, isAuthenticated }) {
  return (
    <Link to={`/user/${user.username}`} className="card hover:border-brand-500/50 transition-colors block">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-brand-600/30 flex items-center justify-center text-brand-400 font-bold text-lg shrink-0">
          {(user.display_name || user.username)[0].toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold truncate">{user.display_name || user.username}</div>
          <div className="text-xs text-slate-400">@{user.username}</div>
          {user.bio && <p className="text-sm text-slate-400 mt-1 line-clamp-2">{user.bio}</p>}
          <div className="text-xs text-slate-500 mt-2">
            {user.portfolio_count} public portfolio{user.portfolio_count !== 1 ? "s" : ""}
          </div>
        </div>
        <ExternalLink className="w-4 h-4 text-slate-600 shrink-0" />
      </div>
    </Link>
  );
}

export function CommunityPage() {
  const { isAuthenticated } = useAuthStore();
  const [search, setSearch] = useState("");

  const { data: users, isLoading } = useQuery({
    queryKey: ["users", search],
    queryFn: () => usersApi.list({ search: search || undefined }),
    staleTime: 1000 * 60 * 2,
  });

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Community</h1>
          <p className="text-slate-400 text-sm mt-1">
            Browse public portfolios and subscribe for full holdings access
          </p>
        </div>
      </div>

      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input pl-9"
          placeholder="Search users…"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="card animate-pulse">
              <div className="h-20 bg-slate-700 rounded" />
            </div>
          ))}
        </div>
      ) : users?.length === 0 ? (
        <div className="card text-center py-12 text-slate-500">No users found</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(users || []).map((u) => (
            <UserCard key={u.id} user={u} isAuthenticated={isAuthenticated} />
          ))}
        </div>
      )}
    </div>
  );
}

export function UserProfilePage() {
  const { username } = useParams();
  const { isAuthenticated, user: me } = useAuthStore();
  const navigate = useNavigate();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["user-profile", username],
    queryFn: () => usersApi.profile(username),
    staleTime: 1000 * 60 * 2,
  });

  const subscribeMutation = useMutation({
    mutationFn: () => paymentsApi.subscribe(username),
    onSuccess: (data) => {
      if (data.checkout_url) {
        window.open(data.checkout_url, "_blank");
      }
    },
    onError: (err) => {
      toast.error(err.response?.data?.detail || "Failed to create subscription");
    },
  });

  if (isLoading) return <div className="text-slate-400">Loading…</div>;
  if (!profile) return <div className="text-slate-400">User not found</div>;

  return (
    <div className="max-w-3xl space-y-6">
      {/* Profile header */}
      <div className="card flex items-start gap-4">
        <div className="w-16 h-16 rounded-full bg-brand-600/30 flex items-center justify-center text-brand-400 font-bold text-2xl shrink-0">
          {(profile.display_name || profile.username)[0].toUpperCase()}
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{profile.display_name || profile.username}</h1>
          <div className="text-slate-400">@{profile.username}</div>
          {profile.bio && <p className="text-slate-300 mt-2">{profile.bio}</p>}
        </div>
        {isAuthenticated && !profile.is_self && (
          <button
            onClick={() => subscribeMutation.mutate()}
            disabled={profile.is_subscribed || subscribeMutation.isPending}
            className={profile.is_subscribed ? "btn-ghost cursor-default" : "btn-primary flex items-center gap-2"}
          >
            {profile.is_subscribed ? (
              "Subscribed ✓"
            ) : (
              <>
                <CreditCard className="w-4 h-4" />
                Subscribe for Holdings
              </>
            )}
          </button>
        )}
        {!isAuthenticated && (
          <Link to="/login" className="btn-primary text-sm">Sign in to subscribe</Link>
        )}
      </div>

      {/* Portfolios */}
      <div>
        <h2 className="font-semibold text-lg mb-3">Public Portfolios</h2>
        {profile.portfolios?.length === 0 ? (
          <div className="card text-slate-500 text-center py-8">No public portfolios</div>
        ) : (
          <div className="space-y-3">
            {(profile.portfolios || []).map((p) => (
              <Link
                key={p.id}
                to={`/portfolio/view/${p.id}`}
                className="card hover:border-brand-500/50 transition-colors block"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-semibold">{p.name}</div>
                    {p.description && <p className="text-sm text-slate-400 mt-0.5">{p.description}</p>}
                    <div className="text-xs text-slate-500 mt-1">
                      {p.holding_count} holdings
                    </div>
                  </div>
                  {!p.holdings_public && (
                    <span className="flex items-center gap-1 text-xs text-amber-400">
                      <Lock className="w-3 h-3" /> Premium
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function PublicPortfolioPage() {
  const { id } = useParams();
  const { isAuthenticated } = useAuthStore();

  const { data: portfolio, isLoading } = useQuery({
    queryKey: ["portfolio", parseInt(id)],
    queryFn: () => portfolioApi.get(parseInt(id)),
    staleTime: 1000 * 60 * 2,
  });

  if (isLoading) return <div className="text-slate-400">Loading…</div>;
  if (!portfolio) return <div className="text-slate-400">Portfolio not found</div>;

  const metrics = portfolio.metrics;
  const holdings = metrics?.holdings_detail || [];

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm text-slate-400">
            <Link to={`/user/${portfolio.owner_username}`} className="hover:text-brand-400">
              @{portfolio.owner_username}
            </Link>
            {" "}/
          </div>
          <h1 className="text-2xl font-bold">{portfolio.name}</h1>
          {portfolio.description && <p className="text-slate-400 text-sm mt-1">{portfolio.description}</p>}
        </div>
        {!portfolio.holdings_visible && (
          <Link to={`/user/${portfolio.owner_username}`} className="btn-primary flex items-center gap-2">
            <CreditCard className="w-4 h-4" />
            Subscribe to view holdings
          </Link>
        )}
      </div>

      {metrics ? (
        <>
          {/* Summary */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Value", value: `$${metrics.total_value?.toLocaleString()}` },
              { label: "Total P&L", value: `${metrics.total_pnl >= 0 ? "+" : ""}$${metrics.total_pnl?.toLocaleString()}`, sub: `${metrics.total_pnl_pct >= 0 ? "+" : ""}${metrics.total_pnl_pct?.toFixed(2)}%`, green: metrics.total_pnl >= 0 },
              { label: "VaR 95%", value: metrics.var_95 ? `$${Math.abs(metrics.var_95).toLocaleString()}` : "—" },
              { label: "Ann. Volatility", value: metrics.annualized_volatility_pct ? `${metrics.annualized_volatility_pct}%` : "—" },
            ].map((m) => (
              <div key={m.label} className="card text-center">
                <div className="text-xs text-slate-400">{m.label}</div>
                <div className={`text-xl font-bold font-mono mt-1 ${m.green === false ? "text-red-400" : m.green ? "text-emerald-400" : ""}`}>
                  {m.value}
                </div>
                {m.sub && <div className="text-xs text-slate-500">{m.sub}</div>}
              </div>
            ))}
          </div>

          {/* Holdings */}
          {portfolio.holdings_visible ? (
            <div className="card overflow-x-auto">
              <h2 className="font-semibold mb-4">Holdings</h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-border text-slate-400 text-left">
                    <th className="pb-2 font-medium">Ticker</th>
                    <th className="pb-2 font-medium text-right">Value</th>
                    <th className="pb-2 font-medium text-right">P&L</th>
                    <th className="pb-2 font-medium text-right">P&L %</th>
                    <th className="pb-2 font-medium text-right">Weight</th>
                  </tr>
                </thead>
                <tbody>
                  {holdings.map((h) => (
                    <tr key={h.id} className="border-b border-surface-border/40">
                      <td className="py-2.5 font-mono font-semibold">{h.ticker}</td>
                      <td className="py-2.5 text-right font-mono">${h.current_value?.toLocaleString() ?? "—"}</td>
                      <td className="py-2.5 text-right">
                        {h.pnl != null && (
                          <span className={h.pnl >= 0 ? "badge-green" : "badge-red"}>
                            {h.pnl >= 0 ? "+" : ""}${h.pnl.toLocaleString()}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-mono">
                        <span className={h.pnl_pct >= 0 ? "text-emerald-400" : "text-red-400"}>
                          {h.pnl_pct >= 0 ? "+" : ""}{h.pnl_pct?.toFixed(2)}%
                        </span>
                      </td>
                      <td className="py-2.5 text-right text-slate-400">{h.weight?.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="card text-center py-12">
              <Lock className="w-8 h-8 text-slate-500 mx-auto mb-3" />
              <p className="text-slate-400">Holdings are only visible to subscribers.</p>
              {!isAuthenticated && (
                <Link to="/login" className="btn-primary mt-4 inline-block">Sign in to subscribe</Link>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="card text-center py-12 text-slate-500">No metrics available</div>
      )}
    </div>
  );
}
