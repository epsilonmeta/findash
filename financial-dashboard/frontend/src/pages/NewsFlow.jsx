import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { newsApi } from "../api";
import { ExternalLink, RefreshCw, Clock } from "lucide-react";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

const SOURCE_COLORS = {
  Reuters: "bg-orange-500/20 text-orange-400",
  "Financial Times": "bg-rose-500/20 text-rose-400",
  "Wall Street Journal": "bg-blue-500/20 text-blue-400",
  CNBC: "bg-cyan-500/20 text-cyan-400",
  "Seeking Alpha": "bg-green-500/20 text-green-400",
  MarketWatch: "bg-purple-500/20 text-purple-400",
  Bloomberg: "bg-indigo-500/20 text-indigo-400",
  "Yahoo Finance": "bg-violet-500/20 text-violet-400",
  "The Economist": "bg-red-500/20 text-red-400",
};

function ArticleCard({ article }) {
  const colorClass = SOURCE_COLORS[article.source] || "bg-slate-700 text-slate-400";
  return (
    <a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      className="card hover:border-brand-500/50 transition-colors group block"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${colorClass}`}>
              {article.source}
            </span>
            <span className="text-xs text-slate-500 capitalize">{article.category}</span>
            {article.published && (
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {dayjs(article.published).fromNow()}
              </span>
            )}
          </div>
          <h3 className="font-medium text-slate-100 group-hover:text-brand-400 transition-colors leading-snug">
            {article.title}
          </h3>
          {article.summary && (
            <p className="text-sm text-slate-400 mt-1.5 line-clamp-2">{article.summary}</p>
          )}
        </div>
        <ExternalLink className="w-4 h-4 text-slate-600 group-hover:text-brand-400 shrink-0 mt-0.5 transition-colors" />
      </div>
    </a>
  );
}

export default function NewsFlowPage() {
  const [category, setCategory] = useState(null);
  const [search, setSearch] = useState("");

  const { data: categories } = useQuery({
    queryKey: ["news-categories"],
    queryFn: newsApi.categories,
    staleTime: Infinity,
  });

  const { data, isLoading, refetch, dataUpdatedAt } = useQuery({
    queryKey: ["news", category],
    queryFn: () => newsApi.getNews({ category: category || undefined, limit: 100 }),
    staleTime: 1000 * 60 * 5,
  });

  const articles = data?.articles || [];
  const filtered = search
    ? articles.filter(
        (a) =>
          a.title?.toLowerCase().includes(search.toLowerCase()) ||
          a.source?.toLowerCase().includes(search.toLowerCase())
      )
    : articles;

  return (
    <div className="max-w-4xl space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">News Flow</h1>
          <p className="text-slate-400 text-sm mt-1">
            Live financial news from top sources
            {dataUpdatedAt ? ` · Updated ${dayjs(dataUpdatedAt).fromNow()}` : ""}
          </p>
        </div>
        <button onClick={() => refetch()} className="btn-ghost p-2" title="Refresh">
          <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input w-48 text-sm py-1.5"
          placeholder="Search headlines…"
        />
        <div className="flex gap-1.5 flex-wrap">
          <button
            onClick={() => setCategory(null)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              !category
                ? "bg-brand-600 border-transparent text-white"
                : "border-surface-border text-slate-400 hover:text-white"
            }`}
          >
            All
          </button>
          {(categories || []).map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c === category ? null : c)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors capitalize ${
                category === c
                  ? "bg-brand-600 border-transparent text-white"
                  : "border-surface-border text-slate-400 hover:text-white"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500 ml-auto">{filtered.length} articles</span>
      </div>

      {/* Articles */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="card animate-pulse">
              <div className="h-4 bg-slate-700 rounded w-24 mb-3" />
              <div className="h-5 bg-slate-700 rounded w-3/4 mb-2" />
              <div className="h-4 bg-slate-700 rounded w-full" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center text-slate-500 py-12">
          No articles found
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((article, i) => (
            <ArticleCard key={article.id || i} article={article} />
          ))}
        </div>
      )}
    </div>
  );
}
