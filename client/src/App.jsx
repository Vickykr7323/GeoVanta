import { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar.jsx";
import Topbar from "./components/Topbar.jsx";
import StatCard from "./components/StatCard.jsx";
import MapPreview from "./components/MapPreview.jsx";
import RiskOverview from "./components/RiskOverview.jsx";
import ServiceHealth from "./components/ServiceHealth.jsx";
import AuthPage from "./components/AuthPage.jsx";
import GeoExplorer from "./components/GeoExplorer.jsx";
import { authApi } from "./services/auth.js";

function DashboardContent() {
  return <>
    <div className="welcome-row">
      <div><p className="panel-kicker">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).toUpperCase()}</p><h1>Good to see you<span>.</span></h1>
        <p className="welcome-copy">Your geospatial intelligence workspace starts here.</p></div>
      <span className="preview-tag"><i /> FOUNDATION PREVIEW</span>
    </div>
    <div className="metric-grid">
      <StatCard label="Analysis projects" value="—" note="Open GeoExplorer to create a project" icon="⌘" tone="mint" />
      <StatCard label="Mapped regions" value="—" note="Draw and save GeoJSON regions" icon="⌖" tone="blue" />
      <StatCard label="Risk assessments" value="—" note="Requires validated datasets" icon="⌁" tone="violet" />
      <StatCard label="Datasets connected" value="0" note="Dataset registration is next" icon="▤" tone="amber" />
    </div>
    <div className="dashboard-main-grid"><MapPreview /><RiskOverview /></div>
    <ServiceHealth />
    <div className="dashboard-note"><span>✧</span><p><strong>Built for evidence-led decisions.</strong> GeoVanta will show source data, model versions and uncertainty alongside every analytical result.</p></div>
  </>;
}

function Placeholder({ section }) {
  const descriptions = {
    "GeoRisk AI": "Run explainable environmental and infrastructure risk assessments.",
    "TerraVision": "Analyze satellite imagery and compare land-cover changes.",
    "GeoMind AI": "Ask questions about selected regions and connected datasets.",
    "Infrastructure": "Map infrastructure assets and manage field observations.",
    "Monitoring": "Track geographic indicators and compare changes over time.",
    "Reports": "Create sourced analytical reports and export results.",
    "Settings": "Manage your workspace preferences and account configuration."
  };
  return <div className="coming-soon panel"><span className="coming-icon">✧</span><p className="panel-kicker">GEOVANTA WORKSPACE</p><h2>{section}</h2><p>{descriptions[section] || "This workspace is being prepared."}</p><span className="coming-label">PLANNED MODULE · NOT YET IMPLEMENTED</span></div>;
}

function AuthLoading() {
  return <main className="auth-loading"><span className="brand-mark">G</span><p>Restoring your secure session…</p></main>;
}

export default function App() {
  const [active, setActive] = useState("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [session, setSession] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let activeRequest = true;
    authApi.refresh()
      .then((payload) => { if (activeRequest) setSession(payload); })
      .catch(() => { if (activeRequest) setSession(null); })
      .finally(() => { if (activeRequest) setCheckingSession(false); });
    return () => { activeRequest = false; };
  }, []);

  async function handleLogout() {
    try { await authApi.logout(); }
    finally { setSession(null); setActive("Overview"); }
  }

  if (checkingSession) return <AuthLoading />;
  if (!session?.accessToken) return <AuthPage onAuthenticated={setSession} />;

  return <div className="app-shell">
    <Sidebar active={active} onNavigate={setActive} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    <main className="app-main">
      <Topbar active={active} onMenu={() => setSidebarOpen(true)} onLogout={handleLogout} user={session.user} />
      <div className={active === "GeoExplorer" ? "content-wrap explorer-content" : "content-wrap"}>
        {active === "Overview" ? <DashboardContent /> :
          active === "GeoExplorer" ? <GeoExplorer accessToken={session.accessToken} /> :
          <Placeholder section={active} />}
      </div>
      <footer className="app-footer"><span>© 2026 GEOVANTA</span><span>Geospatial intelligence, with context.</span><span>v0.2.0 · Developer preview</span></footer>
    </main>
  </div>;
}