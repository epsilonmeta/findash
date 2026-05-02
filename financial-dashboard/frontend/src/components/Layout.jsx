import { NavLink, useNavigate } from "react-router-dom";
import {
  BarChart2, Newspaper, TrendingUp, Users, LineChart,
  LogOut, LogIn, User, Menu, X, Bell,
} from "lucide-react";
import { useState } from "react";
import { useAuthStore } from "../store/auth";

const NAV_ITEMS = [
  { to: "/", label: "Yields", icon: TrendingUp },
  { to: "/news", label: "News", icon: Newspaper },
  { to: "/portfolio", label: "Portfolio", icon: BarChart2 },
  { to: "/charts", label: "Charts", icon: LineChart },
  { to: "/community", label: "Community", icon: Users },
];

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex h-dvh overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-20 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed md:static inset-y-0 left-0 z-30
          flex flex-col w-64 bg-surface-card border-r border-surface-border
          transform transition-transform duration-200
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
        `}
      >
        {/* Logo */}
        <div className="flex items-center gap-2 px-5 py-5 border-b border-surface-border">
          <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center">
            <BarChart2 className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">FinDash</span>
          <button
            className="ml-auto md:hidden text-slate-400"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-brand-600/20 text-brand-500"
                    : "text-slate-400 hover:text-white hover:bg-slate-700/50"
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* User section */}
        <div className="px-3 py-4 border-t border-surface-border">
          {isAuthenticated ? (
            <>
              <NavLink
                to="/profile"
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-700/50 transition-colors"
              >
                <User className="w-4 h-4" />
                <span className="truncate">{user?.display_name || user?.username}</span>
              </NavLink>
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-400 hover:text-red-400 hover:bg-red-400/10 transition-colors w-full"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </>
          ) : (
            <NavLink
              to="/login"
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-400 hover:text-white hover:bg-slate-700/50 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Sign in
            </NavLink>
          )}
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar (mobile) */}
        <header className="flex md:hidden items-center gap-3 px-4 py-3 border-b border-surface-border bg-surface-card">
          <button onClick={() => setSidebarOpen(true)} className="text-slate-400">
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-lg">FinDash</span>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
