import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, ReferenceLine,
} from "recharts";
import { treasuryApi } from "../api";
import { TrendingUp, TrendingDown, Minus, RefreshCw } from "lucide-react";

const PERIOD_OPTIONS = [
  { value: "1mo", label: "1M" },
  { value: "3mo", label: "3M" },
  { value: "6mo", label: "6M" },
  { value: "1y", label: "1Y" },
  { value: "2y", label: "2Y" },
  { value: "5y", label: "5Y" },
];

const COUNTRY_COLORS = {
  US: "#3b82f6",
  JP: "#f59e0b",
  UK: "#10b981",
  DE: "#8b5cf6",
  IN: "#f97316",
  CN: "#ef4444",
  AU: "#06b6d4",
  CA: "#ec4899",
};

function SpreadBadge({ spread }) {
  if (spread == null) return <span className="badge-neutral">—</span>;
  if (spread > 0.5) return <span className="badge-green">+{spread}%</span>;
  if (spread < 0) return <span className="badge-red">{spread}%</span>;
  return <span className="badge-neutral">{spread}%</span>;
}

function YieldBadge({ value }) {
  if (value == null) return <span className="badge-neutral">—</span>;
  return <span className="font-mono text-sm text-slate-200">{value.toFixed(3)}%</span>;
}

export default function TreasuryCurvesPage() {
  const [selectedCountry, setSelectedCountry] = useState("US");
  const [historyPeriod, setHistoryPeriod] = useState("1y");
  const [historyMaturity, setHistoryMaturity] = useState("10Y");
  const [compareMode, setCompareMode] = useState(false);
  const [compareCountries, setCompareCountries] = useState(["US", "JP", "UK", "DE"]);

  const { data: countries } = useQuery({
    queryKey: ["treasury-countries"],
    queryFn: treasuryApi.countries,
  });

  const { data: allCurves, isLoading: allLoading, refetch: refetchAll } = useQuery({
    queryKey: ["treasury-all"],
    queryFn: treasuryApi.allCurves,
    staleTime: 1000 * 60 * 5,
  });

  const { data: curve, isLoading: curveLoading } = useQuery({
    queryKey: ["treasury-curve", selectedCountry],
    queryFn: () => treasuryApi.curve(selectedCountry),
    staleTime: 1000 * 60 * 5,
    enabled: !compareMode,
  });

  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ["treasury-history", selectedCountry, historyMaturity, historyPeriod],
    queryFn: () => treasuryApi.history(selectedCountry, historyMaturity, historyPeriod),
    staleTime: 1000 * 60 * 5,
    enabled: !compareMode,
  });

  // Multi-country 10Y comparison
  const compareQueries = useQuery({
    queryKey: ["treasury-compare", compareCountries.join(",")],
    queryFn: () =>
      Promise.all(compareCountries.map((c) => treasuryApi.history(c, "10Y", historyPeriod))),
    enabled: compareMode,
    staleTime: 1000 * 60 * 5,
  });

  // Merge compare data
  const compareChartData = (() => {
    if (!compareMode || !compareQueries.data) return [];
    const dateMap = {};
    compareQueries.data.forEach((res, idx) => {
      const country = compareCountries[idx];
      (res?.history || []).forEach(({ date, value }) => {
        if (!dateMap[date]) dateMap[date] = { date };
        dateMap[date][country] = value;
      });
    });
    return Object.values(dateMap).sort((a, b) => a.date.localeCompare(b.date));
  })();

  const availableMaturities = curve?.curve?.map((c) => c.maturity) || ["2Y", "5Y", "10Y", "30Y"];

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Treasury Yield Curves</h1>
          <p className="text-slate-400 text-sm mt-1">
            Government bond yields across major economies
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCompareMode((c) => !c)}
            className={`btn-ghost text-sm ${compareMode ? "text-brand-500" : ""}`}
          >
            {compareMode ? "Single View" : "Compare"}
          </button>
          <button onClick={() => refetchAll()} className="btn-ghost p-2" title="Refresh">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Global snapshot table */}
      <div className="card overflow-x-auto">
        <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">
          Global Snapshot — Current Yields
        </h2>
        {allLoading ? (
          <div className="text-slate-500 text-sm">Loading…</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-surface-border text-slate-400">
                <th className="text-left py-2 font-medium">Country</th>
                <th className="text-right py-2 font-medium">2Y</th>
                <th className="text-right py-2 font-medium">10Y</th>
                <th className="text-right py-2 font-medium">Spread (2s10s)</th>
                <th className="text-right py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {(allCurves || []).map((row) => (
                <tr
                  key={row.country}
                  className="border-b border-surface-border/50 hover:bg-slate-700/20 cursor-pointer transition-colors"
                  onClick={() => { setSelectedCountry(row.country); setCompareMode(false); }}
                >
                  <td className="py-2.5 font-medium">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ background: COUNTRY_COLORS[row.country] || "#64748b" }}
                      />
                      {row.country_name}
                    </div>
                  </td>
                  <td className="text-right py-2.5">
                    <YieldBadge value={row.yield_2y} />
                  </td>
                  <td className="text-right py-2.5">
                    <YieldBadge value={row.yield_10y} />
                  </td>
                  <td className="text-right py-2.5">
                    <SpreadBadge spread={row.spread_2y10y} />
                  </td>
                  <td className="text-right py-2.5 text-slate-500 text-xs">
                    {selectedCountry === row.country && !compareMode ? "▶" : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {compareMode ? (
        /* Compare Mode */
        <div className="card">
          <div className="flex flex-wrap gap-2 mb-4">
            <span className="text-sm text-slate-400 font-medium self-center">Comparing 10Y yields:</span>
            {(countries || []).map((c) => (
              <button
                key={c.code}
                onClick={() =>
                  setCompareCountries((prev) =>
                    prev.includes(c.code)
                      ? prev.filter((x) => x !== c.code)
                      : [...prev, c.code]
                  )
                }
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  compareCountries.includes(c.code)
                    ? "border-transparent text-white"
                    : "border-surface-border text-slate-400"
                }`}
                style={
                  compareCountries.includes(c.code)
                    ? { background: COUNTRY_COLORS[c.code] || "#64748b" }
                    : {}
                }
              >
                {c.code}
              </button>
            ))}
            <div className="ml-auto flex gap-1">
              {PERIOD_OPTIONS.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setHistoryPeriod(p.value)}
                  className={`px-2 py-1 rounded text-xs ${
                    historyPeriod === p.value ? "bg-brand-600 text-white" : "btn-ghost"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={380}>
            <LineChart data={compareChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 11 }} tickLine={false} />
              <YAxis
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
                domain={["auto", "auto"]}
              />
              <Tooltip
                contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                formatter={(v) => [`${v}%`]}
              />
              <Legend />
              {compareCountries.map((c) => (
                <Line
                  key={c}
                  type="monotone"
                  dataKey={c}
                  stroke={COUNTRY_COLORS[c] || "#64748b"}
                  dot={false}
                  strokeWidth={2}
                  name={c}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        /* Single country view */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Yield curve */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">
                {allCurves?.find((c) => c.country === selectedCountry)?.country_name || selectedCountry} — Yield Curve
              </h2>
              <select
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                className="input w-auto text-sm py-1"
              >
                {(countries || []).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            {curveLoading ? (
              <div className="h-64 flex items-center justify-center text-slate-500">Loading…</div>
            ) : curve ? (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={curve.curve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="maturity" tick={{ fill: "#94a3b8", fontSize: 12 }} />
                  <YAxis
                    tick={{ fill: "#94a3b8", fontSize: 12 }}
                    tickFormatter={(v) => `${v}%`}
                    domain={["auto", "auto"]}
                  />
                  <Tooltip
                    contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                    formatter={(v) => [`${v}%`, "Yield"]}
                  />
                  <ReferenceLine y={0} stroke="#475569" strokeDasharray="4 4" />
                  <Line
                    type="monotone"
                    dataKey="yield"
                    stroke={COUNTRY_COLORS[selectedCountry] || "#3b82f6"}
                    strokeWidth={2.5}
                    dot={{ r: 5, fill: COUNTRY_COLORS[selectedCountry] || "#3b82f6" }}
                    activeDot={{ r: 7 }}
                    name="Yield"
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-64 flex items-center justify-center text-slate-500">
                No data available
              </div>
            )}
          </div>

          {/* Historical yield */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Historical Yield</h2>
              <div className="flex gap-2">
                <select
                  value={historyMaturity}
                  onChange={(e) => setHistoryMaturity(e.target.value)}
                  className="input w-auto text-sm py-1"
                >
                  {availableMaturities.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <div className="flex gap-1">
                  {PERIOD_OPTIONS.map((p) => (
                    <button
                      key={p.value}
                      onClick={() => setHistoryPeriod(p.value)}
                      className={`px-2 py-1 rounded text-xs ${
                        historyPeriod === p.value ? "bg-brand-600 text-white" : "btn-ghost"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {historyLoading ? (
              <div className="h-64 flex items-center justify-center text-slate-500">Loading…</div>
            ) : history?.history?.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={history.history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#94a3b8", fontSize: 10 }}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                    tickLine={false}
                    tickFormatter={(v) => `${v}%`}
                    domain={["auto", "auto"]}
                  />
                  <Tooltip
                    contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                    formatter={(v) => [`${v.toFixed(3)}%`, `${historyMaturity} yield`]}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={COUNTRY_COLORS[selectedCountry] || "#3b82f6"}
                    dot={false}
                    strokeWidth={2}
                    name={`${historyMaturity} yield`}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-64 flex items-center justify-center text-slate-500">
                No historical data available
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
