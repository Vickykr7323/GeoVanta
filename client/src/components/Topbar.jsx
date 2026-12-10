export default function Topbar({ active, onMenu, onLogout, user }) {
  const initials = (user?.name || "GV").split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return (
    <header className="topbar-app">
      <div className="topbar-left">
        <button className="mobile-menu" aria-label="Open navigation" onClick={onMenu}>☰</button>
        <div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{active}</strong></div>
      </div>
      <div className="topbar-right">
        <span className="topbar-environment"><i /> DEVELOPMENT</span>
        <span className="topbar-divider" />
        <span className="topbar-user" title={user?.email || "Signed in"}>{initials}</span>
        <button className="logout-button" onClick={onLogout}>Sign out</button>
      </div>
    </header>
  );
}