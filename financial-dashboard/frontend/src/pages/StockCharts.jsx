import { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { stocksApi } from "../api";
import { Search, TrendingUp, TrendingDown } from "lucide-react";
import debounce from "../hooks/debounce";

const PERIOD_OPTIONS = [
  { value: "5d", label: "5D" },
  { value: "1mo", label: "1M" },
  { value: "3mo", label: "3M" },
  { value: "6mo", label: "6M" },
  { value: "1y", label: "1Y" },
  { value: "2y", label: "2Y" },
  { value: "5y", label: "5Y" },
];

const INTERVAL_MAP = {
  "5d": "15m",
  "1mo": "1d",
  "3mo": "1d",
  "6mo": "1d",
  "1y": "1d",
  "2y": "1wk",
  "5y": "1wk",
};

const CHART_TYPES = ["candle", "line", "bar"];

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  return (
    <div className="bg-surface-card border border-surface-border rounded-lg p-3 text-xs font-mono space-y-1 min-w-[140px]">
      <div className="text-slate-400">{label?.slice(0, 16)}</div>
      {d.open != null && (
        <>
          <div className="flex justify-between gap-4"><span className="text-slate-400">O</span><span>{d.open}</span></div>
          <div className="flex justify-between gap-4"><span className="text-emerald-400">H</span><span>{d.high}</span></div>
          <div className="flex justify-between gap-4"><span className="text-red-400">L</span><span>{d.low}</span></div>
          <div className="flex justify-between gap-4"><span className="text-slate-100">C</span><span>{d.close}</span></div>
        </>
      )}
      {d.close != null && d.open == null && (
        <div className="flex justify-between gap-4"><span className="text-slate-400">Price</span><span>{d.close}</span></div>
      )}
      {d.volume > 0 && (
        <div className="flex justify-between gap-4 border-t border-surface-border pt-1">
          <span className="text-slate-400">Vol</span>
          <span>{(d.volume / 1e6).toFixed(2)}M</span>
        </div>
      )}
    </div>
  );
}

export default function StockChartsPage() {
  const [ticker, setTicker] = useState("AAPL");
  const [inputTicker, setInputTicker] = useState("AAPL");
  const [period, setPeriod] = useState("1y");
  const [chartType, setChartType] = useState("line");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [showSearch, setShowSearch] = useState(false);

  const interval = INTERVAL_MAP[period] || "1d";

  const { data: history, isLoading: histLoading } = useQuery({
    queryKey: ["stock-history", ticker, period, interval],
    queryFn: () => stocksApi.history(ticker, period, interval),
    staleTime: 1000 * 60 * 2,
    enabled: !!ticker,
  });

  const { data: quote } = useQuery({
    queryKey: ["stock-quote", ticker],
    queryFn: () => stocksApi.quote(ticker),
    staleTime: 1000 * 60,
    enabled: !!ticker,
  });

  const { data: info } = useQuery({
    queryKey: ["stock-info", ticker],
    queryFn: () => stocksApi.info(ticker),
    staleTime: 1000 * 60 * 10,
    enabled: !!ticker,
  });

  const { data: popularTickers } = useQuery({
    queryKey: ["popular-tickers"],
    queryFn: stocksApi.popular,
    staleTime: Infinity,
  });

  const doSearch = useCallback(
    debounce(async (q) => {
      if (!q) { setSearchResults([]); return; }
      try {
        const res = await stocksApi.search(q);
        setSearchResults(res);
      } catch { setSearchResults([]); }
    }, 300),
    []
  );

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    doSearch(e.target.value);
  };

  const selectTicker = (t) => {
    setTicker(t);
    setInputTicker(t);
    setSearchQuery("");
    setSearchResults([]);
    setShowSearch(false);
  };

  const chartData = history?.data || [];
  const positive = quote?.change_pct >= 0;

  // Add candlestick color info
  const enrichedData = chartData.map((d) => ({
    ...d,
    candleColor: d.close >= d.open ? "#10b981" : "#ef4444",
    barHeight: d.high != null ? d.high - d.low : 0,
    bodyBottom: d.open != null ? Math.min(d.open, d.close) : d.close,
    bodyHeight: d.open != null ? Math.abs(d.close - d.open) : 0,
  }));

  return (
    <div className="max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">Stock Charts</h1>

        {/* Search */}
        <div className="relative">
          <div className="flex gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                value={searchQuery || inputTicker}
                onChange={(e) => {
                  setInputTicker(e.target.value);
                  handleSearchChange(e);
                  setShowSearch(true);
                }}
                onFocus={() => setShowSearch(true)}
                className="input pl-9 w-44 text-sm"
                placeholder="Search ticker…"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    selectTicker(inputTicker.toUpperCase());
                  }
                }}
              />
              {showSearch && (searchResults.length > 0) && (
                <div className="absolute top-full left-0 mt-1 bg-surface-card border border-surface-border rounded-lg shadow-xl z-50 w-64 max-h-64 overflow-y-auto">
                  {searchResults.map((r) => (
                    <button
                      key={r.ticker}
                      onClick={() => selectTicker(r.ticker)}
                      className="w-full text-left px-3 py-2 hover:bg-slate-700 text-sm flex justify-between"
                    >
                      <span className="font-mono font-medium">{r.ticker}</span>
                      <span className="text-slate-400 truncate ml-2 text-xs">{r.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Popular quick-select */}
      <div className="flex flex-wrap gap-1.5">
        {(popularTickers || []).slice(0, 15).map((t) => (
          <button
            key={t.ticker}
            onClick={() => selectTicker(t.ticker)}
            className={`px-2.5 py-1 rounded text-xs font-mono font-medium transition-colors border ${
              ticker === t.ticker
                ? "bg-brand-600 border-transparent text-white"
                : "border-surface-border text-slate-400 hover:text-white hover:border-slate-500"
            }`}
          >
            {t.ticker}
          </button>
        ))}
      </div>

      {/* Quote card */}
      {quote && (
        <div className="card flex flex-wrap items-center gap-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold font-mono">{ticker}</span>
              {info?.name && <span className="text-slate-400 text-sm">{info.name}</span>}
            </div>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-3xl font-bold font-mono">
                {quote.price?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
              </span>
              <span className={positive ? "badge-green text-sm" : "badge-red text-sm"}>
                {positive ? "+" : ""}{quote.change?.toFixed(2)} ({positive ? "+" : ""}{quote.change_pct?.toFixed(2)}%)
              </span>
              {positive ? <TrendingUp className="w-5 h-5 text-emerald-400" /> : <TrendingDown className="w-5 h-5 text-red-400" />}
            </div>
          </div>
          {info && (
            <div className="flex gap-4 flex-wrap text-sm ml-auto">
              {info.sector && <div><div className="text-slate-500 text-xs">Sector</div><div>{info.sector}</div></div>}
              {info.pe_ratio && <div><div className="text-slate-500 text-xs">P/E</div><div className="font-mono">{info.pe_ratio.toFixed(1)}</div></div>}
              {info["52w_high"] && <div><div className="text-slate-500 text-xs">52W High</div><div className="font-mono">{info["52w_high"]?.toFixed(2)}</div></div>}
              {info["52w_low"] && <div><div className="text-slate-500 text-xs">52W Low</div><div className="font-mono">{info["52w_low"]?.toFixed(2)}</div></div>}
            </div>
          )}
        </div>
      )}

      {/* Chart card */}
      <div className="card">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="flex gap-1">
            {PERIOD_OPTIONS.map((p) => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value)}
                className={`px-3 py-1 rounded text-xs font-medium ${
                  period === p.value ? "bg-brand-600 text-white" : "btn-ghost"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            {CHART_TYPES.map((t) => (
              <button
                key={t}
                onClick={() => setChartType(t)}
                className={`px-3 py-1 rounded text-xs capitalize ${
                  chartType === t ? "bg-slate-600 text-white" : "btn-ghost"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {histLoading ? (
          <div className="h-80 flex items-center justify-center text-slate-500">Loading chart…</div>
        ) : enrichedData.length === 0 ? (
          <div className="h-80 flex items-center justify-center text-slate-500">No data</div>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={360}>
              <ComposedChart data={enrichedData} margin={{ top: 5, right: 5, bottom: 5, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickLine={false}
                  interval="preserveStartEnd"
                  tickFormatter={(v) => v?.slice(0, 10)}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  tickLine={false}
                  domain={["auto", "auto"]}
                  tickFormatter={(v) => v.toLocaleString()}
                  width={70}
                />
                <Tooltip content={<CustomTooltip />} />
                {chartType === "line" && (
                  <Line
                    type="monotone"
                    dataKey="close"
                    stroke={positive ? "#10b981" : "#ef4444"}
                    dot={false}
                    strokeWidth={2}
                    name="Price"
                  />
                )}
                {chartType === "bar" && (
                  <Bar dataKey="close" fill="#3b82f6" radius={[2, 2, 0, 0]} name="Price" />
                )}
                {chartType === "candle" && (
                  <>
                    <Bar dataKey="barHeight" stackId="candle" fill="transparent" />
                    <Bar
                      dataKey="bodyHeight"
                      stackId="body"
                      shape={({ x, y, width, height, payload }) => {
                        const color = payload.close >= payload.open ? "#10b981" : "#ef4444";
                        return (
                          <rect
                            x={x + width * 0.15}
                            y={y}
                            width={width * 0.7}
                            height={Math.max(height, 1)}
                            fill={color}
                            stroke={color}
                          />
                        );
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="close"
                      stroke="transparent"
                      dot={false}
                      strokeWidth={0}
                    />
                  </>
                )}
              </ComposedChart>
            </ResponsiveContainer>

            {/* Volume chart */}
            <ResponsiveContainer width="100%" height={80}>
              <ComposedChart data={enrichedData} margin={{ top: 0, right: 5, bottom: 0, left: 10 }}>
                <XAxis dataKey="date" hide />
                <YAxis tick={{ fill: "#64748b", fontSize: 10 }} width={70} tickFormatter={(v) => `${(v / 1e6).toFixed(0)}M`} />
                <Bar dataKey="volume" fill="#334155" radius={[1, 1, 0, 0]} name="Volume" />
              </ComposedChart>
            </ResponsiveContainer>
          </>
        )}
      </div>
    </div>
  );
}
