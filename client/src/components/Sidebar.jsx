const navigation = [
  { group: "WORKSPACE", items: [["Overview", "◫"], ["GeoExplorer", "⌖"], ["GeoRisk AI", "⌁"], ["TerraVision", "▧"]] },
  { group: "INTELLIGENCE", items: [["GeoMind AI", "✳"], ["Infrastructure", "⌑"], ["Monitoring", "◷"], ["Reports", "▤"]] }
];

export default function Sidebar({ active, onNavigate, open, onClose }) {
  return (
    <>
      {open && <button className="sidebar-scrim" aria-label="Close navigation" onClick={onClose} />}
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <a className="brand sidebar-brand" href="/" aria-label="GeoVanta home">
          <span className="brand-mark">G</span><span>GeoVanta</span>
        </a>
        <div className="workspace-switcher">
          <span className="workspace-avatar">VG</span>
          <span className="workspace-copy"><strong>Vanta Geo Lab</strong><small>Personal workspace</small></span>
          <span className="switcher-chevron">⌄</span>
        </div>
        <nav className="side-navigation" aria-label="Main navigation">
          {navigation.map((section) => (
            <div className="nav-section" key={section.group}>
              <p>{section.group}</p>
              {section.items.map(([label, icon]) => (
                <button key={label} className={`nav-link ${active === label ? "nav-active" : ""}`}
                  onClick={() => { onNavigate(label); onClose(); }}>
                  <span className="nav-icon">{icon}</span><span>{label}</span>
                  {label === "GeoMind AI" && <span className="nav-new">AI</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="usage-card">
            <span className="usage-icon">✧</span>
            <strong>GeoVanta Preview</strong>
            <p>Your geospatial workspace is being assembled.</p>
            <div className="usage-track"><i /></div>
            <small>Foundation release · v0.1.0</small>
          </div>
          <button className="profile-button" onClick={() => onNavigate("Settings")}>
            <span className="profile-avatar">VK</span>
            <span><strong>Workspace owner</strong><small>Local developer</small></span>
            <span className="profile-more">···</span>
          </button>
        </div>
      </aside>
    </>
  );
}