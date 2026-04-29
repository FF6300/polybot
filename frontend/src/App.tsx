import { Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { useWebSocket } from "./hooks/useWebSocket";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { BacktestingPage } from "./pages/BacktestingPage";
import { CopyTradingPage } from "./pages/CopyTradingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DiscoverTradersPage } from "./pages/DiscoverTradersPage";
import { MarketsPage } from "./pages/MarketsPage";
import { PositionsPage } from "./pages/PositionsPage";
import { ActivityPage } from "./pages/ActivityPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TraderReportPage } from "./pages/TraderReportPage";
import { WalletPage } from "./pages/WalletPage";

export default function App() {
  const { status, latencyMs } = useWebSocket();

  return (
    <AppShell wsStatus={status} latencyMs={latencyMs}>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/markets" element={<MarketsPage />} />
        <Route path="/positions" element={<PositionsPage />} />
        <Route path="/activity" element={<ActivityPage />} />
        <Route path="/copy-trading" element={<CopyTradingPage />} />
        <Route path="/discover" element={<DiscoverTradersPage />} />
        <Route path="/traders/:wallet" element={<TraderReportPage />} />
        <Route path="/backtesting" element={<BacktestingPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/wallet" element={<WalletPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </AppShell>
  );
}
