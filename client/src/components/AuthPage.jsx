import { useState } from "react";
import { authApi } from "../services/auth.js";

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const payload = mode === "register"
        ? await authApi.register({ name, email, password })
        : await authApi.login({ email, password });
      onAuthenticated(payload);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-decoration auth-decoration-one" />
      <div className="auth-decoration auth-decoration-two" />
      <a className="brand auth-brand" href="/">
        <span className="brand-mark">G</span><span>GeoVanta</span>
      </a>
      <section className="auth-card">
        <div className="auth-card-top"><span className="auth-kicker">GEOSPATIAL INTELLIGENCE PLATFORM</span><span className="auth-lock">⌑</span></div>
        <h1>{mode === "login" ? "Welcome back." : "Create your workspace."}</h1>
        <p className="auth-description">{mode === "login" ? "Sign in to continue to your GeoVanta workspace." : "Set up your GeoVanta account to begin exploring."}</p>
        <div className="auth-tabs">
          <button type="button" className={mode === "login" ? "auth-tab active" : "auth-tab"} onClick={() => { setMode("login"); setError(""); }}>Sign in</button>
          <button type="button" className={mode === "register" ? "auth-tab active" : "auth-tab"} onClick={() => { setMode("register"); setError(""); }}>Create account</button>
        </div>
        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "register" && <label>Full name<input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} placeholder="Your name" required /></label>}
          <label>Email address<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} placeholder="you@example.com" required /></label>
          <label>Password<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} minLength={mode === "register" ? 12 : 1} maxLength={128} placeholder={mode === "register" ? "At least 12 characters" : "Enter your password"} required /></label>
          {mode === "register" && <p className="auth-hint">Use at least 12 characters. A longer passphrase is recommended.</p>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in to GeoVanta →" : "Create account →"}</button>
        </form>
        <p className="auth-security">⌑ Secure session · Passwords are hashed before storage</p>
      </section>
      <p className="auth-footer">GEOVANTA · DEVELOPER PREVIEW · v0.1.0</p>
    </main>
  );
}
