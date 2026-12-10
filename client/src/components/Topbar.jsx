export default function Topbar({ active, onMenu }) {
  return (
    <header className="topbar-app">
      <div className="topbar-left">
        <button className="mobile-menu" aria-label="Open navigation" onClick={onMenu}>☰</button>
        <div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{active}</strong></div>
      </div>
      <div className="topbar-right">
        <span className="topbar-environment"><i /> DEVELOPMENT</span>
        <button className="icon-button" aria-label="Notifications">♧<i /></button>
        <span className="topbar-divider" />
        <span className="topbar-user">VK</span>
      </div>
    </header>
  );
}