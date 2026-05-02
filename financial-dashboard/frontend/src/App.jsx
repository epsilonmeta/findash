import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import TreasuryCurvesPage from "./pages/TreasuryCurves";
import NewsFlowPage from "./pages/NewsFlow";
import PortfolioPage from "./pages/Portfolio";
import StockChartsPage from "./pages/StockCharts";
import { CommunityPage, UserProfilePage, PublicPortfolioPage } from "./pages/Community";
import AuthPage from "./pages/Auth";

function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      {/* Auth pages — no sidebar */}
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />

      {/* Main dashboard */}
      <Route
        path="/*"
        element={
          <Layout>
            <Routes>
              <Route path="/" element={<TreasuryCurvesPage />} />
              <Route path="/news" element={<NewsFlowPage />} />
              <Route
                path="/portfolio"
                element={
                  <ProtectedRoute>
                    <PortfolioPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/portfolio/view/:id" element={<PublicPortfolioPage />} />
              <Route path="/charts" element={<StockChartsPage />} />
              <Route path="/community" element={<CommunityPage />} />
              <Route path="/user/:username" element={<UserProfilePage />} />
              <Route path="/subscribe/success" element={
                <div className="card text-center py-16 max-w-md mx-auto">
                  <div className="text-4xl mb-4">🎉</div>
                  <h2 className="text-xl font-bold mb-2">Subscription Activated!</h2>
                  <p className="text-slate-400">You now have full access to this creator's portfolio holdings.</p>
                </div>
              } />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        }
      />
    </Routes>
  );
}
