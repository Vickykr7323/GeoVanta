import { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1";

function Status({ label, state, detail }) {
  return (
    <article className="status-card">
      <div className="status-heading">
        <span>{label}</span>
        <span className={`status-pill ${state === "Online" ? "online" : "waiting"}`}>
          {state}
        </span>
      </div>
      <p>{detail}</p>
    </article>
  );
}

export default function App() {
  const [api, setApi] = useState({ state: "Checking", detail: "Contacting Express API…" });

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_BASE_URL}/health`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`API returned HTTP ${response.status}`);
        return response.json();
      })
      .then((data) => setApi({
        state: "Online",
        detail: `API responding · Database: ${data.database || "status unavailable"}`
      }))
      .catch((error) => {
        if (error.name !== "AbortError") {
          setApi({ state: "Offline", detail: error.message || "Could not reach the API." });
        }
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="page-shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="GeoVanta home">
          <span className="brand-mark">G</span>
          <span>GeoVanta</span>
        </a>
        <span className="environment">DEVELOPER PREVIEW</span>
      </nav>

      <section className="hero">
        <p className="eyebrow">GEOSPATIAL INTELLIGENCE PLATFORM</p>
        <h1>Understand places.<br /><span>Predict risks.</span></h1>
        <p className="hero-copy">
          A new foundation for exploring geographic data, understanding environmental
          change and making better-informed decisions.
        </p>
        <div className="hero-actions">
          <a className="primary-button" href="#services">Check system status <span>↓</span></a>
          <span className="version">Foundation release · v0.1.0</span>
        </div>
      </section>

      <section id="services" className="services">
        <div className="section-heading">
          <div>
            <p className="eyebrow">SYSTEM FOUNDATION</p>
            <h2>Service health</h2>
          </div>
          <span className="live-indicator"><i /> LOCAL ENVIRONMENT</span>
        </div>
        <div className="status-grid">
          <Status label="React Client" state="Online" detail="Vite development server is serving this application." />
          <Status label="Express API" state={api.state} detail={api.detail} />
          <Status label="Python AI Engine" state="Not checked" detail="FastAPI health endpoint will be verified separately." />
        </div>
      </section>

      <footer>
        <span>GEOVANTA</span>
        <span>Built for explainable geospatial intelligence.</span>
      </footer>
    </main>
  );
}