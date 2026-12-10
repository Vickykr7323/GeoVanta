import { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1";
const AI_BASE_URL = import.meta.env.VITE_AI_HEALTH_URL || "http://127.0.0.1:8000/health";

function ServiceRow({ name, status, detail }) {
  const online = status === "Online";
  return <div className="service-row"><span className={`service-indicator ${online ? "service-up" : "service-down"}`} />
    <span className="service-name">{name}</span><span className="service-detail">{detail}</span>
    <span className={`service-state ${online ? "state-up" : "state-down"}`}>{status}</span></div>;
}

export default function ServiceHealth() {
  const [api, setApi] = useState({ status: "Checking", detail: "Connecting…" });
  const [ai, setAi] = useState({ status: "Checking", detail: "Connecting…" });

  useEffect(() => {
    const controller = new AbortController();
    const check = async (url, setter, label) => {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        setter({ status: "Online", detail: label === "API" ? `DB: ${data.database || "not connected"}` : "Health endpoint responding" });
      } catch (error) {
        if (error.name !== "AbortError") setter({ status: "Offline", detail: error.message || "Unavailable" });
      }
    };
    check(`${API_BASE_URL}/health`, setApi, "API");
    check(AI_BASE_URL, setAi, "AI");
    return () => controller.abort();
  }, []);

  return <section className="panel service-panel">
    <div className="panel-heading"><div><span className="panel-kicker">SYSTEM STATUS</span><h3>Services</h3></div><span className="small-muted">Local environment</span></div>
    <ServiceRow name="React client" status="Online" detail="Vite dev server" />
    <ServiceRow name="Express API" status={api.status} detail={api.detail} />
    <ServiceRow name="Python AI" status={ai.status} detail={ai.detail} />
  </section>;
}