const items = [
  { name: "Flood susceptibility", area: "Example assessment · Region A", level: "Pending model", tone: "neutral", score: "—" },
  { name: "Urban heat indicator", area: "Example assessment · Region B", level: "Pending model", tone: "neutral", score: "—" },
  { name: "Land-cover change", area: "Example assessment · Region C", level: "Pending data", tone: "neutral", score: "—" }
];

export default function RiskOverview() {
  return (
    <section className="panel risk-panel">
      <div className="panel-heading">
        <div><span className="panel-kicker">ANALYSIS QUEUE</span><h3>Risk assessments</h3></div>
        <button className="text-button" type="button">View all <span>→</span></button>
      </div>
      <div className="risk-list">
        {items.map((item) => (
          <div className="risk-row" key={item.name}>
            <span className="risk-symbol">⌁</span>
            <span className="risk-copy"><strong>{item.name}</strong><small>{item.area}</small></span>
            <span className={`risk-state ${item.tone}`}>{item.level}</span>
            <strong className="risk-score">{item.score}</strong>
          </div>
        ))}
      </div>
      <p className="panel-footnote">No risk scores are displayed until a validated dataset and model are connected.</p>
    </section>
  );
}