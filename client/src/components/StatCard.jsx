export default function StatCard({ label, value, note, icon, tone = "mint" }) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <span className={`metric-icon tone-${tone}`}>{icon}</span>
      </div>
      <strong className="metric-value">{value}</strong>
      <p>{note}</p>
    </article>
  );
}