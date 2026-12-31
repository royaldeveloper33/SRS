import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import "./App.css";
import "./theme.css";

const token = () => sessionStorage.getItem("srs-token");
const readAccountRegistry = () => {
  try {
    const accounts = JSON.parse(sessionStorage.getItem("srs-accounts") || "[]");
    return Array.isArray(accounts) ? accounts : [];
  } catch (error) {
    console.error("Unable to read saved accounts:", error);
    return [];
  }
};
const saveAccountRegistry = (value) => {
  const accounts = readAccountRegistry();
  const next = [
    value,
    ...accounts.filter((account) => account.user?.id !== value.user?.id)
  ];
  sessionStorage.setItem("srs-accounts", JSON.stringify(next));
  return next;
};
const removeAccountFromRegistry = (accountId) => {
  const next = readAccountRegistry().filter(
    (account) => account.user?.id !== accountId
  );
  sessionStorage.setItem("srs-accounts", JSON.stringify(next));
  return next;
};
const apiBase = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const api = async (path, options = {}) => {
  const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(token() ? { Authorization: `Bearer ${token()}` } : {}), ...(options.headers || {}) };
  const response = await fetch(`${apiBase}${path}`, { ...options, headers });
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("json") ? await response.json() : response.ok ? await response.blob() : await response.text();
  if (!response.ok) throw new Error(typeof body === "string" ? body || `Request failed (${response.status})` : body?.error || `Request failed (${response.status})`);
  return body;
};
const date = (value) => value ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—";
const projectIconColors = ["#7863aa", "#526c9f", "#a15f91", "#4c827e", "#aa744c", "#687da8"];
const projectIconColor = (value) => {
  const key = String(value ?? "");
  const colorIndex = [...key].reduce(
    (value, character) => (value * 31 + character.charCodeAt(0)) % projectIconColors.length,
    0
  );
  return projectIconColors[colorIndex];
};
const profileGradient = (value) => {
  const key = String(value ?? "");
  const colorIndex = [...key].reduce(
    (result, character) => (result * 31 + character.charCodeAt(0)) % projectIconColors.length,
    0
  );
  const nextColor = (colorIndex + 2) % projectIconColors.length;
  return `linear-gradient(135deg, ${projectIconColors[colorIndex]}, ${projectIconColors[nextColor]})`;
};
const Brand = () => <div className="brand" aria-label="SRS AI"><span className="brand-mark" title="SRS AI">S</span><span>SRS <i>AI</i></span></div>;
const GenerateLoader = ({ label = "Opening your project...", detail = "Loading requirements workspace...", progress }) => (
  <div className="op-loader-container" role="status" aria-live="polite">
    <div className="op-loader-badge">S</div>
    <h2 className="op-loader-title">{label}</h2>
    <p className="op-loader-detail">
      {detail}
      {typeof progress === "number" && ` ${progress}%`}
    </p>
    {typeof progress === "number" && (
      <div className="op-progress-bar">
        <div className="op-progress-fill" style={{ width: `${progress}%` }} />
      </div>
    )}
  </div>
);
const InlineLoader = ({ children = "Working…" }) => <span className="inline-loader" role="status"><i />{children}</span>;
const questionChoices = (question) => { const match = question.match(/\[([^\]]+)\]/); if (match) return match[1].split("|").map((item) => item.trim()).filter(Boolean); return /^(do |is |are |will |can |should |does |has |have )/i.test(question.trim()) ? ["Yes", "No"] : []; };
function QuestionAnswer({ question, value, onChange, onSave, busy }) {
  const [editing, setEditing] = useState(false);
  const choices = Array.isArray(question.choices) && question.choices.length ? question.choices : questionChoices(question.question);
  const isYesNo = question.answer_type === "yes_no" || (choices.length === 2 && choices.includes("Yes") && choices.includes("No"));
  if (question.answer && !editing) return <div><p className="answer">{question.answer}</p><div className="answer-actions"><button className="text-btn" type="button" onClick={() => { onChange(question.answer); setEditing(true); }}>Edit answer</button><button className="text-btn" type="button" onClick={() => onSave("Skipped")}>Skip</button></div></div>;
  if (choices.length) return <div className={`choice-answer ${isYesNo ? "yes-no" : ""}`}>{choices.map((choice) => <button type="button" className={value === choice ? "selected" : ""} key={choice} onClick={() => { onChange(choice); onSave(choice, [choice]); }} disabled={Boolean(busy)}>{choice}</button>)}</div>;
  return <div className="answer-row"><input placeholder="Write the client answer…" value={value || ""} onChange={(event) => onChange(event.target.value)} /><button onClick={() => onSave(value)} disabled={Boolean(busy)}>{busy ? <InlineLoader>Saving…</InlineLoader> : "Save"}</button></div>;
}

function Auth({ onLogin }) {
  const [register, setRegister] = useState(false);const [loginProgress, setLoginProgress] = useState(0); const [googleProgress, setGoogleProgress] = useState(0); const [verification, setVerification] = useState(null); const [form, setForm] = useState({ name: "", email: "", password: "" }); const [code, setCode] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);const [srsProgress, setSrsProgress] = useState(0); const [showPassword, setShowPassword] = useState(false);
const submit = async (event) => {
  event.preventDefault();
  setBusy(true);
  setError("");

  if (!register) {
    setLoginProgress(10);

    const progressTimer = setInterval(() => {
      setLoginProgress((current) => {
        if (current >= 90) {
          clearInterval(progressTimer);
          return current;
        }

        return current + 10;
      });
    }, 200);
  }

  try {
    const result = await api(`/api/auth/${register ? "register" : "login"}`, {
      method: "POST",
      body: JSON.stringify(form)
    });

    if (!register) {
      setLoginProgress(100);
    }

    if (result.requiresVerification) {
      setVerification(result.email);
    } else {
      sessionStorage.setItem("showWelcomeScreen", "true");
      onLogin(result);
    }
  } catch (err) {
    setError(err.message);
    setLoginProgress(0);
  } finally {
    setBusy(false);
  }
};  
  const verify = async (event) => { event.preventDefault(); setBusy(true); setError(""); try { const res = await api("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ email: verification, code }) }); sessionStorage.setItem("showWelcomeScreen", "true"); onLogin(res); } catch (err) { setError(err.message); } finally { setBusy(false); } };
  const changeMode = () => { setRegister(!register); setVerification(null); setError(""); setCode(""); };
 const googleLogin = async (response) => {
  setBusy(true);
  setError("");
  setGoogleProgress(10);

  const progressTimer = setInterval(() => {
    setGoogleProgress((current) => {
      if (current >= 90) {
        clearInterval(progressTimer);
        return current;
      }

      return current + 10;
    });
  }, 200);

  try {
    const result = await api("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({
        credential: response.credential
      })
    });

    setGoogleProgress(100);
await new Promise((resolve) => setTimeout(resolve, 800));
    sessionStorage.setItem("showWelcomeScreen", "true");
    onLogin(result);
  } catch (err) {
    setError(err.message);
    setGoogleProgress(0);
  } finally {
    clearInterval(progressTimer);
    setBusy(false);
  }
};
 return (
    <main className="auth-page">
      <section className="brand-panel">
        <Brand />
        <div className="brand-content">
          <small>✦ AI-POWERED REQUIREMENTS</small>
          <h1>
Build better software
            <br />
            requirements,<em>faster.</em>
          </h1>
          <p>
            Turn early-stage software ideas into complete, structured
            requirements your whole team can understand.
          </p>
          <b>Ask the right clarification questions</b>
          <b>Generate a professional SRS in minutes</b>
          <b>Keep every version in one workspace</b>
        
        </div>
        <footer>© 2026 SRS AI. Professional requirements made simple.</footer>
      </section>

      <section className="form-panel">
        <div className="auth-card">
          {verification ? (
            <>
              <small>EMAIL VERIFICATION</small>
              <h2>Check your inbox</h2>
              <p>
                We sent a six-digit verification code to <b>{verification}</b>.
              </p>
              <form onSubmit={verify} className="otp-form">
                <label>
                  Verification code
                  <input
                    className="otp-input"
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength="6"
                    placeholder="000000"
                    value={code}
                    onChange={(e) =>
                      setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                  />
                </label>
                {error && <div className="message error">{error}</div>}
                <button
                  className="primary-btn full"
                  disabled={busy || code.length !== 6}
                >
                  {busy ? <InlineLoader>Verifying…</InlineLoader> : "Verify email →"}
                </button>
              </form>
              <div className="switch">
                <button onClick={() => setVerification(null)}>
                  ← Use a different email
                </button>
              </div>
            </>
          ) : (
            <>
              {register && <small>START FOR FREE</small>}
              <h2>{register ? "Create your account" : "Welcome Back"}</h2>
              <p>
                {register
                  ? "We'll send a verification code to your email address."
                  : "Jump back into your requirement specs and active projects."}
              </p>

              <form onSubmit={submit}>
                {register && (
                  <label>
                    Full name
                    <input
                      required
                      minLength="2"
                      value={form.name}
                      onChange={(e) =>
                        setForm({ ...form, name: e.target.value })
                      }
                    />
                  </label>
                )}

                <label>
                  Email address
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                  />
                </label>

                <div className="password-field-group">
                  <div className="password-label-row">
                    <label htmlFor="login-password">Password</label>
                    {!register && (
                      <button
                        type="button"
                        className="forgot-password-btn"
                        onClick={() => {
                          alert(
                            "Password reset instructions can be sent to your email."
                          );
                        }}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="password-field">
                    <input
                      id="login-password"
                      required
                      minLength="8"
                      type={showPassword ? "text" : "password"}
                      value={form.password}
                      onChange={(e) =>
                        setForm({ ...form, password: e.target.value })
                      }
                    />
                   <button
  type="button"
  className="password-eye-btn"
  onClick={() => setShowPassword((prev) => !prev)}
  aria-label={showPassword ? "Hide password" : "Show password"}
  title={showPassword ? "Hide password" : "Show password"}
>
  <PasswordToggleIcon visible={showPassword} />
</button>
                  </div>
                </div>

                {error && <div className="message error">{error}</div>}

                <button className="primary-btn full" disabled={busy}>
                  {busy && !register && googleProgress === 0 ? (
                    <div className="login-progress">
                      <span>Signing in... {loginProgress}%</span>
                      <div className="login-progress-bar">
                        <div
                          className="login-progress-fill"
                          style={{ width: `${loginProgress}%` }}
                        ></div>
                      </div>
                    </div>
                  ) : busy && register ? (
                    <InlineLoader>Sending code…</InlineLoader>
                  ) : register ? (
                    "Create account →"
                  ) : (
                    "Login →"
                  )}
                </button>
              </form>

              {!register && (
                <>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      width: "100%",
                      gap: "12px",
                      margin: "22px 0",
                    }}
                  >
                    <div
                      style={{
                        flex: 1,
                        height: "1px",
                        backgroundColor: "#e5eaeb",
                      }}
                    />
                    <span
                      style={{
                        color: "#9aa5a8",
                        fontSize: "9px",
                        fontWeight: 700,
                        letterSpacing: "1px",
                      }}
                    >
                      OR
                    </span>
                    <div
                      style={{
                        flex: 1,
                        height: "1px",
                        backgroundColor: "#e5eaeb",
                      }}
                    />
                  </div>

                  <div className="google-login-wrapper">
                  <div
                      id="google-login-button"
                      style={{
                        display: googleProgress > 0 ? "none" : "flex",
                      }}
                      ref={(element) => {
                        if (
                          element &&
                          window.google &&
                          !element.hasChildNodes()
                        ) {
                          window.google.accounts.id.initialize({
                            client_id:
                              "550669966742-j4skr00ft24feoluajdn2jcu9fgl61jb.apps.googleusercontent.com",
                            callback: googleLogin,
                          });

                          const buttonWidth = Math.min(
                            Math.max(element.offsetWidth || 300, 220),
                            400
                          );

                          window.google.accounts.id.renderButton(element, {
                            theme: "outline",
                            size: "large",
                            shape: "rectangular",
                            width: buttonWidth,
                            text: "continue_with",
                          });
                        }
                      }}
                    ></div>

                    {googleProgress > 0 && (
                      <div className="google-progress" role="status" aria-live="polite">
                        <span>Signing in with Google... {googleProgress}%</span>
                        <div className="login-progress-bar">
                          <div
                            className="login-progress-fill"
                            style={{ width: `${googleProgress}%` }}
                          />
                        </div>
                      </div>
                    )}
                    </div>
                </>
              )}

              <div className="switch">
                {register ? "Already have an account?" : "New to SRS AI?"}{" "}
                <button onClick={changeMode}>
                  {register ? "Sign in" : "Create account"}
                </button>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
function Sidebar({ page, navigate, user }) {
  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" /></svg> },
    { id: "projects", label: "Projects", icon: <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M8 9h8M8 13h6" /></svg> },
    { id: "templates", label: "Templates", icon: <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></svg> },
    { id: "announcements", label: "Announcements", icon: <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 11l14-5v12L3 13v-2z" /><path d="M17 9a3 3 0 0 1 0 6" /></svg> },
    { id: "about", label: "About SRS AI", icon: <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M12 10v6M12 7h.01" /></svg> },
    { id: "notifications", label: "Notification History", icon: <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg> },
    { id: "settings", label: "Settings", icon: <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg> },
    { id: "help", label: "Help & Support", icon: <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M9.6 9a2.5 2.5 0 0 1 4.8.8c0 2-2.4 2.5-2.4 4.2M12 17h.01" /></svg> },
    ...(user?.email?.toLowerCase() === "sabeel1775@gmail.com"
      ? [{ id: "admin-support", label: "Admin Support", icon: <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 10l9-7 9 7v10H3V10z" /><path d="M9 20v-6h6v6" /></svg> }]
      : []),
  ];

  const activePage = page === "project" ? "projects" : page;

  const renderGroup = (title, ids) => {
    const items = navItems.filter((item) => ids.includes(item.id));
    if (!items.length) return null;
    return (
      <div className="srs-sb-section">
        <span className="srs-sb-heading">{title}</span>
        <div className="srs-sb-list">
          {items.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`srs-sb-item ${isActive ? "srs-sb-active" : ""}`}
                onClick={() => navigate(item.id)}
                title={item.label}
              >
                <span className="srs-sb-icon">{item.icon}</span>
                <span className="srs-sb-text">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <aside className="srs-sb srs-sb-expanded">
      <div className="srs-sb-top">
        <div className="srs-sb-brand">
          <span className="srs-sb-badge">S</span>
          <span className="srs-sb-logo">
            SRS <em>AI</em>
          </span>
        </div>
      </div>

      <nav className="srs-sb-nav" aria-label="Primary navigation">
        {renderGroup("WORKSPACE", ["dashboard", "projects", "templates"])}
        {renderGroup("INFORMATION", ["announcements", "about"])}
        {renderGroup("ACCOUNT & SUPPORT", ["notifications", "settings", "help"])}
        {renderGroup("ADMINISTRATION", ["admin-support"])}
      </nav>
    </aside>
  );
}
function MobileNav({ page, navigate, user }) {
  const [moreOpen, setMoreOpen] = useState(false);

  const isAdmin = user?.email?.toLowerCase() === "sabeel1775@gmail.com";

  const moreItems = [
    {
      id: "announcements",
      label: "Announcements",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 11l14-5v12L3 13v-2z" />
          <path d="M17 9a3 3 0 0 1 0 6" />
        </svg>
      )
    },
    {
      id: "about",
      label: "About SRS AI",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 10v6M12 7h.01" />
        </svg>
      )
    },
    {
      id: "settings",
      label: "Settings",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      )
    },
    {
      id: "help",
      label: "Help & Support",
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.6 9a2.5 2.5 0 0 1 4.8.8c0 2-2.4 2.5-2.4 4.2M12 17h.01" />
        </svg>
      )
    },
    ...(isAdmin
      ? [
          {
            id: "admin-support",
            label: "Admin Support",
            icon: (
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 10l9-7 9 7v10H3V10z" />
                <path d="M9 20v-6h6v6" />
              </svg>
            )
          }
        ]
      : [])
  ];

  const isMoreActive = moreItems.some((item) => item.id === page);

  const handleSelect = (targetPage) => {
    setMoreOpen(false);
    navigate(targetPage);
  };

  return (
    <>
      {moreOpen && (
        <div
          className="mobile-more-backdrop"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      )}

      {moreOpen && (
        <div className="mobile-more-menu" role="menu" aria-label="More navigation options">
          {moreItems.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className={`mobile-more-item ${page === item.id ? "active" : ""}`}
              onClick={() => handleSelect(item.id)}
            >
              <span className="mobile-more-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}

      <nav className="mobile-nav" aria-label="Main navigation">
        <button
          type="button"
          className={page === "dashboard" ? "active" : ""}
          onClick={() => handleSelect("dashboard")}
        >
          <i>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" />
            </svg>
          </i>
          <span>Dashboard</span>
        </button>

        <button
          type="button"
          className={page === "projects" || page === "project" ? "active" : ""}
          onClick={() => handleSelect("projects")}
        >
          <i>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M8 9h8M8 13h6" />
            </svg>
          </i>
          <span>Projects</span>
        </button>

        <button
          type="button"
          className={page === "templates" ? "active" : ""}
          onClick={() => handleSelect("templates")}
        >
          <i>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6M8 13h8M8 17h5" />
            </svg>
          </i>
          <span>Templates</span>
        </button>

        <button
          type="button"
          className={isMoreActive || moreOpen ? "active" : ""}
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((prev) => !prev)}
        >
          <i>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="5" cy="12" r="1.6" fill="currentColor" />
              <circle cx="12" cy="12" r="1.6" fill="currentColor" />
              <circle cx="19" cy="12" r="1.6" fill="currentColor" />
            </svg>
          </i>
          <span>More</span>
        </button>
      </nav>
    </>
  );
}
function ProjectOverviewTools({ openProject }) {
  const [projects, setProjects] = useState([]);
  const [message, setMessage] = useState("");
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [showLoginStrip, setShowLoginStrip] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowLoginStrip(false);
    }, 4500);
    return () => clearTimeout(timer);
  }, []);

  const load = useCallback(async () => {
    try {
      setProjects(await api("/api/projects?sort=updated"));
    } catch (error) {
      setMessage(error.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const action = async (project, actionName) => {
    try {
      const result = await api(`/api/projects/${project.id}/${actionName}`, { method: "POST" });
      if (actionName === "duplicate") return openProject(result.id);
      setMessage(
        actionName === "favorite"
          ? result.is_favorite
            ? "Project added to favorites."
            : "Project removed from favorites."
          : "Project archived."
      );
      await load();
    } catch (error) {
      setMessage(error.message);
    }
  };

  const deadlineLabel = (deadline) => {
    if (!deadline) return "No deadline";
    const days = Math.ceil((new Date(deadline).getTime() - Date.now()) / 86400000);
    return days < 0 ? `${Math.abs(days)} days overdue` : days === 0 ? "Due today" : `${days} days left`;
  };

  return (
    <>

    </>
  );
}

function WorkspaceSettingsPanel() {
  const [saved, setSaved] = useState(false);
  const [preferences, setPreferences] = useState(() =>
    JSON.parse(
      localStorage.getItem("srs-workspace-preferences") ||
        '{"projectType":"Web application","language":"English","srsTemplate":"IEEE 830 Standard","reminders":true,"compact":false,"autoSave":true}'
    )
  );

  const save = (event) => {
    event.preventDefault();
    localStorage.setItem("srs-workspace-preferences", JSON.stringify(preferences));
    window.dispatchEvent(new Event("srs-preferences-changed"));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
 <form
  className="settings-card workspace-pref-card panel"
  onSubmit={save}
>
      <div className="workspace-pref-header">
        <span className="workspace-pref-eyebrow">WORKSPACE PREFERENCES</span>
        <h3>Make SRS AI work your way</h3>
        <p>These options are saved on this device and used when you plan new projects.</p>
      </div>

      {saved && (
        <div className="message notice" role="status">
          Workspace preferences saved on this device.
        </div>
      )}

      <div className="workspace-pref-grid"
        style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
        <div className="workspace-pref-field">
          <label htmlFor="default-project-type">Default project type</label>
          <select
            id="default-project-type"
            value={preferences.projectType || "Web application"}
            onChange={(e) =>
              setPreferences({ ...preferences, projectType: e.target.value })
            }
          >
            <option value="Web application">Web application</option>
            <option value="Mobile application">Mobile application</option>
            <option value="Desktop software">Desktop software</option>
            <option value="API / Backend service">API / Backend service</option>
          </select>
        </div>

        <div className="workspace-pref-field">
          <label htmlFor="default-doc-lang">Default document language</label>
          <select
            id="default-doc-lang"
            value={preferences.language || "English"}
            onChange={(e) =>
              setPreferences({ ...preferences, language: e.target.value })
            }
          >
            <option value="English">English</option>
            <option value="Spanish">Spanish</option>
            <option value="French">French</option>
            <option value="German">German</option>
          </select>
        </div>

        <div className="workspace-pref-field">
          <label htmlFor="default-srs-template">Default SRS template</label>
          <select
            id="default-srs-template"
            value={preferences.srsTemplate || "IEEE 830 Standard"}
            onChange={(e) =>
              setPreferences({ ...preferences, srsTemplate: e.target.value })
            }
          >
            <option value="IEEE 830 Standard">IEEE 830 Standard</option>
            <option value="Agile User Stories">Agile User Stories</option>
            <option value="Startup MVP Spec">Startup MVP Spec</option>
            <option value="Academic / Capstone SRS">Academic / Capstone SRS</option>
          </select>
        </div>

        <label className="workspace-switch-row" htmlFor="toggle-reminders">
          <span className="workspace-switch-label">Show deadline reminders</span>
          <span className="workspace-switch">
            <input
              id="toggle-reminders"
              type="checkbox"
              checked={Boolean(preferences.reminders)}
              onChange={(e) =>
                setPreferences({ ...preferences, reminders: e.target.checked })
              }
            />
            <span className="workspace-switch-slider" />
          </span>
        </label>

        <label className="workspace-switch-row" htmlFor="toggle-compact">
          <span className="workspace-switch-label">Use compact project cards</span>
          <span className="workspace-switch">
            <input
              id="toggle-compact"
              type="checkbox"
              checked={Boolean(preferences.compact)}
              onChange={(e) =>
                setPreferences({ ...preferences, compact: e.target.checked })
              }
            />
            <span className="workspace-switch-slider" />
          </span>
        </label>

        <label className="workspace-switch-row" htmlFor="toggle-autosave">
          <span className="workspace-switch-label">Auto-save SRS drafts</span>
          <span className="workspace-switch">
            <input
              id="toggle-autosave"
              type="checkbox"
              checked={preferences.autoSave !== false}
              onChange={(e) =>
                setPreferences({ ...preferences, autoSave: e.target.checked })
              }
            />
            <span className="workspace-switch-slider" />
          </span>
        </label>
      </div>

      <div className="workspace-pref-footer">
        <button type="submit" className="primary-btn workspace-save-btn">
          Save workspace preferences
        </button>
      </div>
    </form>
  );
}
const PAGE_HEADERS = {
  dashboard: {
  },
  projects: {
  },
  templates: {
  },
  announcements: {
  },
  about: {
  },
  notifications: {
  },
  settings: {
  },
  help: {
  },
  "admin-support": {
  },
  practice: {
  },
};
function Layout({ page, navigate, user, logout, theme, changeTheme, children }) {

  const [topbarUnreadCount, setTopbarUnreadCount] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentTheme, setCurrentTheme] = useState(
    () => localStorage.getItem("srs-theme") || theme || "light"
  );
  const [profileMenuOpen, setProfileMenuOpen] = useState(
    () => sessionStorage.getItem("srs-profile-menu-open") === "true"
  );
  const [accountPanelOpen, setAccountPanelOpen] = useState(false);
  const [switchPanelOpen, setSwitchPanelOpen] = useState(false);
  const [accountDetails, setAccountDetails] = useState(null);
  const [accountError, setAccountError] = useState("");
  const [switchError, setSwitchError] = useState("");
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [availableAccounts, setAvailableAccounts] = useState(readAccountRegistry);
  const [addAccountOpen, setAddAccountOpen] = useState(false);
  const [addAccountForm, setAddAccountForm] = useState({ email: "", password: "" });
  const [addAccountError, setAddAccountError] = useState("");
  const [addingAccount, setAddingAccount] = useState(false);
  const profileMenuRef = useRef(null);
  const menuAccounts = [
    { token: token(), user },
    ...availableAccounts.filter((account) => account.user?.id !== user.id)
  ];

  useEffect(() => {
    if (!profileMenuOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!profileMenuRef.current?.contains(event.target)) {
        setProfileMenuOpen(false);
        sessionStorage.setItem("srs-profile-menu-open", "false");
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [profileMenuOpen]);

  useEffect(() => {
    setAccountDetails(null);
    setAccountError("");
  }, [user.id]);

  const showAccountDetails = async () => {
    setAccountPanelOpen((current) => !current);
    setSwitchPanelOpen(false);
    setAccountError("");

    if (accountDetails) return;

    try {
      setAccountDetails(await api("/api/me"));
    } catch (err) {
      setAccountError(err.message || "Unable to load account details");
    }
  };

  const addAccount = async (event) => {
    event.preventDefault();
    setAddingAccount(true);
    setAddAccountError("");

    try {
      const result = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: addAccountForm.email.trim(),
          password: addAccountForm.password
        })
      });
      const nextAccounts = saveAccountRegistry(result);
      setAvailableAccounts(nextAccounts);
      setAddAccountForm({ email: "", password: "" });
      setAddAccountOpen(false);
    } catch (err) {
      setAddAccountError(err.message || "Unable to add account");
    } finally {
      setAddingAccount(false);
    }
  };

  const showSwitchAccounts = () => {
    setSwitchPanelOpen((current) => !current);
    setAccountPanelOpen(false);
    setSwitchError("");
  };

  const switchAccount = async (account) => {
    if (account.user?.id === user.id || switchingAccount) return;

    setSwitchingAccount(true);
    setSwitchError("");

    try {
      const result = await api("/api/auth/switch-account", {
        method: "POST",
        body: JSON.stringify({ token: account.token })
      });
      const nextAccounts = saveAccountRegistry(result);
      sessionStorage.setItem("srs-token", result.token);
      sessionStorage.setItem("srs-session", JSON.stringify(result.user));
      setAvailableAccounts(nextAccounts);
      window.dispatchEvent(new CustomEvent("srs-account-switched", { detail: result }));
      window.location.reload();
    } catch (err) {
      setSwitchError(err.message || "Unable to switch accounts");
    } finally {
      setSwitchingAccount(false);
    }
  };

  const removeAccount = (account) => {
    if (account.user?.id === user.id) return;
    setAvailableAccounts(removeAccountFromRegistry(account.user?.id));
  };

const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const applyDomTheme = (nextTheme) => {
      const normalized = nextTheme === "dark" ? "dark" : "light";
      setCurrentTheme(normalized);
      document.documentElement.setAttribute("data-theme", normalized);
      document.documentElement.classList.remove("light", "dark");
      document.documentElement.classList.add(normalized);
      document.body.setAttribute("data-theme", normalized);
      document.body.classList.remove("light", "dark");
      document.body.classList.add(normalized);
      document.querySelectorAll(".app").forEach((el) => {
        el.classList.remove("light", "dark");
        el.classList.add(normalized);
      });
    };

    applyDomTheme(localStorage.getItem("srs-theme") || theme || "light");

    const handleThemeSync = (event) => {
      const nextTheme = event?.detail || localStorage.getItem("srs-theme") || "light";
      applyDomTheme(nextTheme);
    };

    window.addEventListener("srs-theme-changed", handleThemeSync);
    window.addEventListener("storage", handleThemeSync);
    return () => {
      window.removeEventListener("srs-theme-changed", handleThemeSync);
      window.removeEventListener("storage", handleThemeSync);
    };
  }, [page, theme]);

  const handleTopbarThemeChange = (nextTheme) => {
    const normalized = nextTheme === "dark" ? "dark" : "light";
    localStorage.setItem("srs-theme", normalized);
    setCurrentTheme(normalized);
    document.documentElement.setAttribute("data-theme", normalized);
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(normalized);
    document.body.setAttribute("data-theme", normalized);
    document.body.classList.remove("light", "dark");
    document.body.classList.add(normalized);
    document.querySelectorAll(".app").forEach((el) => {
      el.classList.remove("light", "dark");
      el.classList.add(normalized);
    });
    window.dispatchEvent(new CustomEvent("srs-theme-changed", { detail: normalized }));
    if (typeof changeTheme === "function") {
      changeTheme(normalized);
    }
  };

  useEffect(() => {
    const loadUnreadCount = async () => {
      try {
        const data = await api("/api/notifications");
        setTopbarUnreadCount(data.unreadCount || 0);
      } catch (err) {
        console.error("Unable to load notification count:", err);
      }
    };

    loadUnreadCount();

    window.addEventListener("notifications-updated", loadUnreadCount);

    return () => {
      window.removeEventListener("notifications-updated", loadUnreadCount);
    };
  }, []);

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={`app ${currentTheme}`}>
      <Sidebar {...{ page, navigate, user }} />
      <main className="main">
        <header className="topbar">
          <div className="topbar-left">
            <div className="topbar-brand">
              <span className="topbar-logo-badge">S</span>
              <span className="topbar-brand-text">
                SRS <strong>AI</strong>
              </span>
            </div>

            <span className="topbar-divider" aria-hidden="true" />

            <div className="topbar-date-stack">
              <strong className="topbar-date-day">
                {now.toLocaleDateString("en-US", { weekday: "long" })}
              </strong>
              <span className="topbar-date-full">
                {now.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>
          </div>
{/* Right: Search Bar, Notification Bell & Avatar-Only Profile Dropdown */}
          <div className="topbar-actions">
            <div className="topbar-search">
              <svg
                className="topbar-search-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                className="topbar-search-input"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchQuery.trim()) {
                    navigate("projects");
                  }
                }}
              />
              <kbd className="topbar-search-kbd">Ctrl K</kbd>
            </div>

            <button
              type="button"
              className="notification-bell"
              onClick={() => navigate("notifications")}
              aria-label="Open notification history"
              title="Notifications"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
              </svg>

              {topbarUnreadCount > 0 && (
                <span className="notification-dot" />
              )}
            </button>

<<<<<<< HEAD
            <details className="topbar-profile">
              <summary className="topbar-avatar-only" aria-label={`Profile: ${user.name}`}>
=======
            <details
              ref={profileMenuRef}
              className="topbar-profile"
              open={profileMenuOpen}
            >
              <summary
                aria-label={`Profile: ${user.name}`}
                aria-expanded={profileMenuOpen}
                onClick={(event) => {
                  event.preventDefault();
                  setProfileMenuOpen((current) => {
                    const next = !current;
                    sessionStorage.setItem("srs-profile-menu-open", String(next));
                    return next;
                  });
                }}
              >
>>>>>>> 5ce2e63da3fc12b20f29086f620c9cebfaaf218c
                <span
                  className="topbar-avatar"
                  style={{ backgroundImage: profileGradient(user.id ?? user.email ?? user.name) }}
                >
                  {user.profile_image || user.profilePhoto
                    ? <img src={user.profile_image || user.profilePhoto} alt="" />
                    : user.name?.trim().charAt(0).toUpperCase() || "U"}
                </span>
              </summary>

              <div className="topbar-profile-menu profile-dropdown-card">
                <div className="profile-dropdown-header">
                  <span
                    className="profile-dropdown-avatar"
                    style={{ backgroundImage: profileGradient(user.id ?? user.email ?? user.name) }}
                  >
                    {user.profile_image || user.profilePhoto
                      ? <img src={user.profile_image || user.profilePhoto} alt="" />
                      : user.name?.trim().charAt(0).toUpperCase() || "U"}
                  </span>
                  <div className="profile-dropdown-info">
                    <b>{user.name}</b>
                    <span>{user.email}</span>
                  </div>
                </div>

<<<<<<< HEAD
                <div className="profile-dropdown-divider" />

                <button
                  type="button"
                  className="profile-dropdown-theme-row"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTopbarThemeChange(currentTheme === "dark" ? "light" : "dark");
                  }}
                >
                  <span className="profile-theme-label">
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                    </svg>
                    Dark Mode
                  </span>

                  <span
                    className={`profile-toggle-switch ${currentTheme === "dark" ? "is-on" : ""}`}
                    aria-hidden="true"
                  >
                    <span className="profile-toggle-thumb" />
                  </span>
                </button>

                <div className="profile-dropdown-divider" />

                <button
                  type="button"
                  className="profile-dropdown-item"
                  onClick={() => navigate("settings")}
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                  </svg>
                  Settings
                </button>

                <button
                  type="button"
                  className="profile-dropdown-item is-danger"
                  onClick={logout}
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  Sign out
                </button>
=======
                <button type="button" onClick={() => navigate("settings")}>Settings</button>
                <button type="button" onClick={showAccountDetails}>Account</button>
                {accountPanelOpen && (
                  <div className="profile-menu-panel">
                    {accountError ? (
                      <span>{accountError}</span>
                    ) : accountDetails ? (
                      <>
                        <b>{accountDetails.name}</b>
                        <span>{accountDetails.email}</span>
                        {accountDetails.created_at && (
                          <span>Created {date(accountDetails.created_at)}</span>
                        )}
                        {accountDetails.last_login_at && (
                          <span>Last login {date(accountDetails.last_login_at)}</span>
                        )}
                        {accountDetails.google_email && (
                          <span>Google {accountDetails.google_email}</span>
                        )}
                      </>
                    ) : (
                      <span>Loading account details...</span>
                    )}
                    <button
                      type="button"
                      className="profile-menu-add-btn"
                      onClick={() => setAddAccountOpen((current) => !current)}
                    >
                      Add Another Account
                    </button>
                    {addAccountOpen && (
                      <form className="profile-add-account-form" onSubmit={addAccount}>
                        <label>
                          Email
                          <input
                            type="email"
                            required
                            autoComplete="username"
                            value={addAccountForm.email}
                            onChange={(event) =>
                              setAddAccountForm((current) => ({
                                ...current,
                                email: event.target.value
                              }))
                            }
                          />
                        </label>
                        <label>
                          Password
                          <input
                            type="password"
                            required
                            autoComplete="current-password"
                            value={addAccountForm.password}
                            onChange={(event) =>
                              setAddAccountForm((current) => ({
                                ...current,
                                password: event.target.value
                              }))
                            }
                          />
                        </label>
                        {addAccountError && <span>{addAccountError}</span>}
                        <button type="submit" disabled={addingAccount}>
                          {addingAccount ? "Adding account..." : "Add account"}
                        </button>
                      </form>
                    )}
                  </div>
                )}
                <button type="button" onClick={showSwitchAccounts}>Switch Account</button>
                {switchPanelOpen && (
                  <div className="profile-menu-panel">
                    <b>Available accounts</b>
                    {menuAccounts.map((account) => (
                      <div
                        className="profile-account-row"
                        key={account.user?.id || account.user?.email}
                      >
                        <button
                          type="button"
                          disabled={switchingAccount || account.user?.id === user.id}
                          onClick={() => switchAccount(account)}
                        >
                          {account.user?.name || account.user?.email}
                          <small>{account.user?.email}</small>
                        </button>
                        {account.user?.id !== user.id && (
                          <button
                            type="button"
                            className="profile-account-remove"
                            aria-label={`Remove ${account.user?.email}`}
                            onClick={() => removeAccount(account)}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                    {switchError && <span>{switchError}</span>}
                  </div>
                )}
                <button type="button" onClick={() => navigate("practice")}>Practice</button>
                <button type="button" onClick={logout}>Sign out</button>
>>>>>>> 5ce2e63da3fc12b20f29086f620c9cebfaaf218c
              </div>
            </details>
          </div>
          </header>

        {page === "dashboard" && (
          <div className="overview-shell">
            <ProjectOverviewTools openProject={(id) => navigate("project", id)} />
          </div>
        )}

        <div className="workspace-page-title-bar">
          <h2>{(PAGE_HEADERS[page] || PAGE_HEADERS.dashboard).title}</h2>
          <p className="workspace-page-subtitle">
            {(PAGE_HEADERS[page] || PAGE_HEADERS.dashboard).subtitle}
          </p>
        </div>

        {children}
      </main>
      <MobileNav {...{ page, navigate, user }} />
    </div>
  );
}
function Dashboard({ user, navigate, openProject, logout, page }){
const [loading, setLoading] = useState(true);
const [projectProgress, setProjectProgress] = useState(0);
const [projects, setProjects] = useState([]); const [stats, setStats] = useState({ total: 0, draft: 0, completed: 0, exported: 0 }); const [search, setSearch] = useState(""); const [status, setStatus] = useState(""); const [sort, setSort] = useState("updated"); const [form, setForm] = useState({ name: "", clientIdea: "", client_name: "", deadline: "", notes: "", color: "#1aa67a", icon: "▤", projectType: "Web application", audience: "Business users", priority: "Fast MVP" }); const [showCreate, setShowCreate] = useState(false); const [error, setError] = useState("");
const load = useCallback(async () => {
  setLoading(true);
  setProjectProgress(10);

  const progressTimer = window.setInterval(() => {
    setProjectProgress((value) => {
      if (value >= 90) return value;
      if (value < 40) return 40;
      if (value < 70) return 70;
      return 90;
    });
  }, 400);

  try {
    const [result, dashboardStats] = await Promise.all([api(`/api/projects?search=${encodeURIComponent(search)}&status=${status}&sort=${sort}`), api("/api/dashboard/stats")]);
    setProjects(result); setStats(dashboardStats);
    setProjectProgress(100);
  } catch (err) {
    setError(err.message);
  } finally {
    window.clearInterval(progressTimer);
    setLoading(false);
    setProjectProgress(0);
  }
}, [search, status, sort]);  useEffect(() => { const timer = setTimeout(load, 180); return () => clearTimeout(timer); }, [load]);
  const create = async (event) => { event.preventDefault(); try { const project = await api("/api/projects", { method: "POST", body: JSON.stringify({ ...form, notes: [form.notes, `AI setup: ${form.projectType}; Audience: ${form.audience}; Priority: ${form.priority}`].filter(Boolean).join("\n") }) }); setShowCreate(false); setForm({ name: "", clientIdea: "", client_name: "", deadline: "", notes: "", color: "#1aa67a", icon: "▤", projectType: "Web application", audience: "Business users", priority: "Fast MVP" }); openProject(project.id); } catch (err) { setError(err.message); } };
  const remove = async (project) => { if (!window.confirm(`Delete ${project.name}? This permanently removes its SRS, versions, and exports.`)) return; try { await api(`/api/projects/${project.id}`, { method: "DELETE" }); await load(); } catch (err) { setError(err.message); } };
  const duplicate = async (project) => { try { const copy = await api(`/api/projects/${project.id}/duplicate`, { method: "POST" }); openProject(copy.id); } catch (err) { setError(err.message); } };
  const archive = async (project) => { try { await api(`/api/projects/${project.id}/archive`, { method: "POST" }); await load(); } catch (err) { setError(err.message); } };
  const favorite = async (project) => { try { await api(`/api/projects/${project.id}/favorite`, { method: "POST" }); await load(); } catch (err) { setError(err.message); } };
  return <Layout user={user} page="dashboard" navigate={navigate} logout={logout}><section className="content"><div className="welcome"><div><small>
    </small><h1>Good to see you, {user.name.split(" ")[0]}.</h1><p>Turn ideas into requirements your team can build with confidence.</p></div><button className="primary-btn" onClick={() => setShowCreate(true)}>＋ New project</button></div><div className="dashboard-stats" aria-label="Workspace statistics"><article><strong>{stats.total}</strong><span>Total projects</span></article><article><strong>{stats.draft}</strong><span>Draft projects</span></article><article><strong>{stats.completed}</strong><span>Completed</span></article><article><strong>{stats.exported}</strong><span>Documents exported</span></article></div>{error && <div className="message error">{error}</div>}<div className="toolbar"><input placeholder="Search projects…" value={search} onChange={(e) => setSearch(e.target.value)} /><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option><option value="draft">Draft</option><option value="in_progress">In progress</option><option value="complete">Complete</option><option value="archived">Archived</option></select><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="updated">Recently updated</option><option value="name">Name</option></select></div><section className="panel">{loading ? <GenerateLoader
  label={`Opening your project... ${projectProgress}%`}
  detail="Loading your requirements workspace…"
  progress={projectProgress}
/> : projects.length === 0 ? <div className="empty"><b>{search || status ? "No matching projects" : "Your workspace is empty"}</b><span>{search || status ? "Try a different filter." : "Create your first project to get started."}</span></div> : <><div className="project-row header"><span>Project</span><span>Status</span><span>Updated</span><span /></div>{projects.map((project) => <div className="project-row" key={project.id}><button className="project-link" onClick={() => openProject(project.id)}><i style={{ backgroundColor: project.color || projectIconColor(project.id) }} aria-hidden="true">{project.icon || project.name?.trim().charAt(0).toUpperCase() || "P"}</i><span><b>{project.is_favorite ? "★ " : ""}{project.name}</b><small className="project-client">{project.client_name || "No client"}</small></span></button><span className="status">{project.status.replace("_", " ")}</span><span>{date(project.updated_at)}</span><button className="row-delete" title={`Delete ${project.name}`} onClick={() => remove(project)}>×</button></div>)}</>}</section></section>{showCreate && <Modal title="Create a project" onClose={() => setShowCreate(false)}><form onSubmit={create}><label>Project name<input required maxLength="255" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Client name <small>(optional)</small><input maxLength="150" placeholder="Client or company name" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} /></label><label>What are you building?<textarea required rows="5" value={form.clientIdea} onChange={(e) => setForm({ ...form, clientIdea: e.target.value })} /></label><div className="member-since-row">
  <span className="member-since-icon">▦</span>
  <span className="member-since-label">Member since</span>
  <strong className="member-since-date">
    {user.created_at ? date(user.created_at) : "Date unavailable"}
  </strong>
</div><button className="primary-btn full">Create project →</button></form></Modal>}</Layout>;
}
function DashboardV2({ page, user, navigate, logout, openProject }) {
  const welcomeKey = `srs-welcome-complete-${user.id || user.email}`;
  const [showLoginBanner, setShowLoginBanner] = useState(true);
  

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowLoginBanner(false);
    }, 4500);
    return () => clearTimeout(timer);
  }, []);

  const [projects, setProjects] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [quickIdea, setQuickIdea] = useState("");
  const [isReady, setIsReady] = useState(false);

useEffect(() => {
  if (projects.length > 0) {
    setIsReady(true);
    return;
  }
  const timer = setTimeout(() => setIsReady(true), 2000);
  return () => clearTimeout(timer);
}, [projects]);
  const latestProject = projects[0] || null;
  const activeProject = latestProject;
  const [error, setError] = useState("");
  const [showWelcome, setShowWelcome] = useState(true);
  const [form, setForm] = useState({ name: "", clientIdea: "", client_name: "", deadline: "", projectType: "Web application" });
  const [creating, setCreating] = useState(false);
  const [createStep, setCreateStep] = useState(0);
  const [overviewSection, setOverviewSection] = useState("all");

  const load = useCallback(async () => {
    try {
      setProjects(await api("/api/projects?sort=deadline"));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const finishWelcome = () => {
    localStorage.setItem(welcomeKey, "true");
    setShowWelcome(false);
  };
const create = async (event) => {
    event.preventDefault();
    if (creating) return;

    setCreating(true);
    setCreateStep(1);
    setError("");

    const t1 = setTimeout(() => setCreateStep(2), 700);
    const t2 = setTimeout(() => setCreateStep(3), 1500);

    try {
      const project = await api("/api/projects", {
        method: "POST",
        body: JSON.stringify({ ...form, notes: `Project type: ${form.projectType}` })
      });

      await new Promise((resolve) => setTimeout(resolve, 400));
      clearTimeout(t1);
      clearTimeout(t2);
      finishWelcome();
      openProject(project.id);
    } catch (err) {
      clearTimeout(t1);
      clearTimeout(t2);
      setError(err.message);
      setCreating(false);
      setCreateStep(0);
    }
  };
  const dueText = (deadline) => {
    if (!deadline) return "No target date";
    const days = Math.ceil((new Date(deadline) - new Date()) / 86400000);
    return days < 0
      ? `${Math.abs(days)} days overdue`
      : days === 0
      ? "Due today"
      : `Due in ${days} days`;
  };

  const action = async (project, actionName) => {
    try {
      if (actionName === "duplicate") {
        const duplicate = await api(`/api/projects/${project.id}/duplicate`, { method: "POST" });
        openProject(duplicate.id);
        return;
      }

      await api(`/api/projects/${project.id}/${actionName}`, { method: "POST" });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const overviewProjects =
    overviewSection === "favorite"
      ? projects.filter((project) => project.is_favorite)
      : overviewSection === "archive"
        ? projects.filter((project) => project.status === "archived")
        : projects.filter((project) => project.status !== "archived").slice(0, 4);

  const activeProjects = projects.filter((project) => !["complete", "archived"].includes(project.status)).length;
  const approvedProjects = projects.filter((project) => project.status === "complete").length;
  const urgentProjects = projects.filter((project) => {
    if (!project.deadline || project.status === "complete" || project.status === "archived") return false;
    const days = Math.ceil((new Date(project.deadline) - new Date()) / 86400000);
    return days <= 3;
  }).length;
  const upcomingDeadlines = projects
    .filter((project) => project.deadline && project.status !== "complete" && project.status !== "archived")
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
    .slice(0, 4);

    const theme = localStorage.getItem("srs-theme") || "light";
const changeTheme = (nextTheme) => {
  const normalized = nextTheme === "dark" ? "dark" : "light";
  localStorage.setItem("srs-theme", normalized);

  document.documentElement.setAttribute("data-theme", normalized);
  document.documentElement.classList.remove("light", "dark");
  document.documentElement.classList.add(normalized);

  document.body.setAttribute("data-theme", normalized);
  document.body.classList.remove("light", "dark");
  document.body.classList.add(normalized);

  document.querySelectorAll(".app").forEach((el) => {
    el.classList.remove("light", "dark");
    el.classList.add(normalized);
  });

  window.dispatchEvent(new CustomEvent("srs-theme-changed", { detail: normalized }));
};
const [isDriveConnected, setIsDriveConnected] = useState(
  Boolean(user?.google_connected)
);

useEffect(() => {
  api("/api/me")
    .then((result) => {
      setIsDriveConnected(Boolean(result?.google_connected));
    })
    .catch(() => {});
}, []);
const handleQuickStart = () => {
  if (quickIdea.trim()) {
    setForm((prev) => ({ ...prev, clientIdea: quickIdea.trim() }));
  }
  setShowCreate(true);
};
  return (
 <Layout page={page} navigate={navigate} user={user} logout={logout} theme={theme} changeTheme={changeTheme}>
      <section className="content dashboard-content">
        {page === "projects" ? (
          <div className="welcome dashboard-hero">
            <div>
              <small>WORKSPACE</small>
              <h1>Projects</h1>
              <p>Create, organize, and manage your SRS documents and team workspaces.</p>
            </div>
            <button className="primary-btn hero-cta" onClick={() => setShowCreate(true)}>＋ New project</button>
          </div>
        ) : (
          <header className="ws-hero-card">
            <div className="ws-hero-left">
              <span className="ws-hero-pill">YOUR WORKSPACE</span>
              <h1>
                Welcome back, {user?.name?.split(" ")[0] || "Sabeel"}.{" "}
                <span className="ws-hero-sparkle" aria-hidden="true">✧</span>
              </h1>
              <p>Track your active projects, key metrics, and upcoming deadlines at a glance.</p>
            </div>

            <div className="ws-hero-right">
              <span className="ws-status-pill">
                <span className="ws-status-dot" aria-hidden="true" />
                Active Workspace · {projects.length} {projects.length === 1 ? "Project" : "Projects"}
              </span>
              <small className="ws-last-updated">Last updated: Today</small>
            </div>
          </header>
        )}

        {error && <div className="message error">{error}</div>}
            {page === "dashboard" && isReady && (
    <>
    <section className="dash-compact-stats-row" aria-label="Dashboard stats">
  {/* Box 1: AI Quick-Start */}
  <article className="dash-stat-box" onClick={() => setShowCreate(true)}>
    <div className="dash-stat-icon-wrapper">
      <span className="dash-stat-icon">✦</span>
    </div>
    <div className="dash-stat-content">
      <small>AI QUICK-START</small>
      <div className="dash-stat-main">
        <strong>Generate SRS</strong>
        <span className="dash-stat-arrow">→</span>
      </div>
      <span className="dash-stat-badge">Prompt</span>
    </div>
  </article>

  {/* Box 2: SRS Readiness */}
  <article className="dash-stat-box" onClick={() => setPage("projects")}>
    <div className="dash-stat-icon-wrapper">
      <span className="dash-stat-icon">🎯</span>
    </div>
    <div className="dash-stat-content">
      <small>SRS READINESS</small>
      <div className="dash-stat-main">
        <strong>60% Ready</strong>
      </div>
      <div className="dash-mini-progress">
  <div className="dash-mini-progress-fill" style={{ width: "60%" }} />
</div>
      <span className="dash-stat-sub">42 rules drafted</span>
    </div>
  </article>

  {/* Box 3: Discovery Questions */}
  <article className="dash-stat-box" onClick={() => setPage("projects")}>
    <div className="dash-stat-icon-wrapper">
      <span className="dash-stat-icon">💬</span>
    </div>
    <div className="dash-stat-content">
      <small>DISCOVERY QUESTIONS</small>
      <div className="dash-stat-main">
        <strong>4 Pending</strong>
      </div>
      <span className="dash-stat-badge warning">Action required</span>
    </div>
  </article>

  {/* Box 4: Export & Sync */}
  <article className="dash-stat-box" onClick={() => setPage("settings")}>
    <div className="dash-stat-icon-wrapper">
      <span className="dash-stat-icon">☁</span>
    </div>
    <div className="dash-stat-content">
      <small>EXPORT & SYNC</small>
      <div className="dash-stat-main">
        <strong>Drive Sync</strong>
      </div>
      <span className="dash-stat-badge success">Auto-saved</span>
    </div>
  </article>
</section>

    <section className="qs-spotlight-card">
  {/* Left: AI Quick-Start */}
  <div className="qs-pane">
    <span className="qs-eyebrow">✦ AI QUICK-START</span>
    <h2>What are you building today?</h2>
    <p className="qs-desc">
      Enter your software idea to instantly kickstart a structured SRS document with AI.
    </p>

    <div className="qs-input-row">
      <div className="qs-input-wrap">
        <span className="qs-input-icon" aria-hidden="true">✎</span>
        <input
          type="text"
          className="qs-input"
          placeholder="e.g., A food delivery app with driver tracking and real-time orders..."
          value={quickIdea}
          onChange={(e) => setQuickIdea(e.target.value)}
        />
      </div>
      <button
        type="button"
        className="qs-primary-btn"
        onClick={handleQuickStart}
      >
        Generate SRS →
      </button>
    </div>

    <div className="qs-templates">
      <span className="qs-templates-label">Or start with a template:</span>
      <div className="qs-chip-row">
        <button
          type="button"
          className="qs-chip"
          onClick={() => setQuickIdea("E-Commerce App with cart, checkout, and order tracking")}
        >
          <span aria-hidden="true">🛒</span> E-Commerce App
        </button>
        <button
          type="button"
          className="qs-chip"
          onClick={() => setQuickIdea("SaaS CRM with pipelines, contacts, and analytics")}
        >
          <span aria-hidden="true">⚙</span> SaaS CRM
        </button>
        <button
          type="button"
          className="qs-chip"
          onClick={() => setQuickIdea("Patient Booking system with doctor schedules and reminders")}
        >
          <span aria-hidden="true">📅</span> Patient Booking
        </button>
      </div>
    </div>
  </div>

 {/* Right: Active Project Spotlight */}
  <div className="sp-pane">
    <div className="sp-header-row">
      <span className="qs-eyebrow">⚡ RESUME WORKSPACE</span>
      <button
        type="button"
        className="sp-view-all"
        onClick={() => navigate("projects")}
      >
        View all projects →
      </button>
    </div>

    <h2>Active Project Spotlight</h2>

    <div className="sp-inner-box">
      <div className="sp-project-top">
        <div className="sp-project-identity">
          <div className="sp-monogram">
            {(activeProject?.name || "Flipkart").charAt(0).toUpperCase()}
          </div>
          <div>
            <small className="sp-type-label">SOFTWARE PROJECT</small>
            <strong className="sp-project-name">
              {activeProject?.name || "Flipkart"}
            </strong>
          </div>
        </div>
        <span className="sp-status-pill">
          <span className="sp-status-dot" aria-hidden="true" />
          {activeProject?.status || "Draft"}
        </span>
      </div>

      <div className="sp-progress-head">
        <span>SRS Readiness</span>
        <strong>{activeProject?.readiness ?? 60}%</strong>
      </div>
      <div className="sp-progress-track">
        <div
          className="sp-progress-fill"
          style={{ width: `${activeProject?.readiness ?? 60}%` }}
        />
      </div>

      {/* 2-column mini stat boxes */}
      <div className="sp-mini-stats">
        <div className="sp-mini-stat neutral">
          <strong>{activeProject?.rulesDrafted ?? 42}</strong>
          <span>requirements</span>
          <small>drafted</small>
        </div>
        <div className="sp-mini-stat warning">
          <strong>{activeProject?.pendingQuestions ?? 4}</strong>
          <span>pending questions</span>
          <small>discovery questions</small>
        </div>
      </div>

      <button
        type="button"
        className="qs-primary-btn sp-resume-btn"
        onClick={() => navigate("project", activeProject?.id)}
      >
        Resume Editing →
      </button>
    </div>
  </div>

</section>
  </>
)}
        {page === "dashboard" && (
          <section className="dash-bottom-grid" aria-label="Workspace overview">
            {/* LEFT: Recent projects */}
            <div className="panel dash-card-box">
              <div className="dash-card-head">
                <h3>Recent projects</h3>
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => navigate("projects")}
                >
                  View all →
                </button>
              </div>

              {projects.length > 0 ? (
                <div className="dash-project-list">
                  {projects.slice(0, 3).map((project) => (
                    <article key={project.id} className="dash-project-item">
                      <div className="dash-project-left">
                        <i
                          className="dash-project-avatar"
                          style={{
                            backgroundColor:
                              project.color || projectIconColor(project.id),
                          }}
                        >
                          {project.icon ||
                            project.name?.trim().charAt(0).toUpperCase() ||
                            "P"}
                        </i>
                        <div className="dash-project-meta">
                          <b>{project.name}</b>
                          <small>
                            Client: {project.client_name || "Not added"}
                          </small>
                          <div className="dash-project-tags">
                            <span className="dash-status-pill">
                              {project.status?.replace("_", " ") || "draft"}
                            </span>
                            <small className="dash-updated-text">
                              Updated {date(project.updated_at)}
                            </small>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="dash-open-btn"
                        onClick={() => openProject(project.id)}
                      >
                        Open workspace →
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty compact-empty">
                  <b>No projects yet</b>
                  <span>Create your first project to get started.</span>
                </div>
              )}

              <button
                type="button"
                className="dash-add-project-card"
                onClick={() => setShowCreate(true)}
              >
                <span className="dash-add-plus">＋</span>
                <span>
                  <b>Add another project</b>
                  <small>Turn another client idea into an SRS</small>
                </span>
              </button>
            </div>

            {/* RIGHT: Upcoming deadlines + Recent activity */}
            <div className="dash-side-stack">
              <div className="panel dash-card-box">
                <div className="dash-card-head">
                  <h3>Upcoming deadlines</h3>
                </div>

                {upcomingDeadlines.length > 0 ? (
                  <div className="dash-deadline-list">
                    {upcomingDeadlines.slice(0, 3).map((project) => (
                      <button
                        key={project.id}
                        type="button"
                        className="dash-deadline-row"
                        onClick={() => openProject(project.id)}
                      >
                        <div>
                          <b>{project.name}</b>
                          <small className="dash-deadline-date">
                            Due{" "}
                            {new Date(project.deadline).toLocaleDateString(
                              undefined,
                              { month: "short", day: "numeric", year: "numeric" }
                            )}
                          </small>
                        </div>
                        <span className="dash-days-pill">
                          {dueText(project.deadline)}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="dash-empty-text">
                    No upcoming deadlines yet. Add a target date to a project.
                  </p>
                )}
              </div>

              <div className="panel dash-card-box">
                <div className="dash-card-head">
                  <h3>Recent activity</h3>
                </div>

                {projects.length > 0 ? (
                  <div className="dash-activity-list">
                    {projects.slice(0, 4).map((project) => (
                      <div key={project.id} className="dash-activity-row">
                        <span className="dash-activity-dot">✓</span>
                        <span className="dash-activity-text">
                          Updated <b>{project.name}</b>
                        </span>
                        <small>{date(project.updated_at)}</small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="dash-empty-text">
                    Your recent workspace activity will appear here.
                  </p>
                )}
              </div>
            </div>
          </section>
        )}
       {page === "projects" && (
  <section className="dashboard-card-grid unified-stats-bar" aria-label="Project summary">
    <article className="dashboard-card">
      <span className="dashboard-card-icon total" aria-hidden="true">▤</span>
      <div className="dashboard-card-body">
        <small>TOTAL PROJECTS</small>
        <strong>{projects.length}</strong>
        <p>All projects in your workspace</p>
        <span className="stat-pill total">Active workspace</span>
      </div>
    </article>

    <article className="dashboard-card">
      <span className="dashboard-card-icon active" aria-hidden="true">↗</span>
      <div className="dashboard-card-body">
        <small>ACTIVE WORK</small>
        <strong>{activeProjects}</strong>
        <p>Projects currently in progress</p>
        <span className="stat-pill active">
          {activeProjects} in progress
        </span>
      </div>
    </article>

    <article className="dashboard-card">
      <span className="dashboard-card-icon approved" aria-hidden="true">✓</span>
      <div className="dashboard-card-body">
        <small>APPROVED</small>
        <strong>{approvedProjects}</strong>
        <p>Projects ready to deliver</p>
        <span className="stat-pill approved">Ready</span>
      </div>
    </article>

    <article className={`dashboard-card ${urgentProjects ? "alert" : ""}`}>
      <span className="dashboard-card-icon deadline" aria-hidden="true">◷</span>
      <div className="dashboard-card-body">
        <small>DEADLINE ALERTS</small>
        <strong>{urgentProjects}</strong>
        <p>{urgentProjects ? "Due soon or overdue" : "Nothing urgent right now"}</p>
        <span className={`stat-pill deadline ${urgentProjects ? "alert" : ""}`}>
          {urgentProjects ? "Action needed" : "All clear"}
        </span>
      </div>
    </article>
  </section>
)}
        {page !== "dashboard" && <>
              <section className="project-overview-tools panel">
        <div className="section-head">
          <div>
            <small>PROJECT OVERVIEW</small>
            <h2>Quick project tools</h2>
            <p>Keep important projects organised and on schedule.</p>
          </div>
          <div className="overview-section-actions" aria-label="Project overview sections">
            <button
              type="button"
              className={`overview-section-btn ${overviewSection === "favorite" ? "active" : ""}`}
              aria-pressed={overviewSection === "favorite"}
              onClick={() =>
                setOverviewSection((current) => current === "favorite" ? "all" : "favorite")
              }
            >
              Favorite
            </button>
            <button
              type="button"
              className={`overview-section-btn ${overviewSection === "archive" ? "active" : ""}`}
              aria-pressed={overviewSection === "archive"}
              onClick={() =>
                setOverviewSection((current) => current === "archive" ? "all" : "archive")
              }
            >
              Archive
            </button>
          </div>
        </div>
        {overviewProjects.length ? (
          <div className="overview-list">
            {overviewProjects.map((project) => (
              <article key={project.id} className="overview-item">
                <button className="overview-main" onClick={() => openProject(project.id)}>
                  <i style={{ background: project.color || projectIconColor(project.id) }}>
                    {project.icon || project.name?.charAt(0).toUpperCase() || "P"}
                  </i>
                  <span>
                    <b>{project.name}</b>
                    <small>
                      {project.client_name || "No client added"} · {dueText(project.deadline)}
                    </small>
                  </span>
                </button>
                <span className={`overview-status ${project.status}`}>{project.status.replace("_", " ")}</span>
                <div className="overview-actions">
                  <button
                    type="button"
                    className={project.is_favorite ? "favorite-active" : ""}
                    title={project.is_favorite ? "Remove from Favorites" : "Add to Favorites"}
                    aria-pressed={project.is_favorite}
                    onClick={() => action(project, "favorite")}
                  >
                    {project.is_favorite ? "★" : "☆"}
                  </button>
                  <button title="Duplicate" onClick={() => action(project, "duplicate")}>
                    ⧉
                  </button>
                  <button
                    title={project.status === "archived" ? "Restore" : "Archive"}
                    onClick={() =>
                      action(project, project.status === "archived" ? "restore" : "archive")
                    }
                  >
                    {project.status === "archived" ? "↩" : "⌑"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty">
            <b>
              {overviewSection === "favorite"
                ? "No favorite projects"
                : overviewSection === "archive"
                  ? "No archived projects"
                  : "No projects yet"}
            </b>
            <span>
              {overviewSection === "favorite"
                ? "Favorite a project to see it here."
                : overviewSection === "archive"
                  ? "Archived projects will appear here."
                  : "Create your first project to use these tools."}
            </span>
          </div>
        )}
      </section>
        <section className="panel deadline-calendar">
          <div className="section-head">
            <div>
              <small>UPCOMING DEADLINES</small>
              <h2>Delivery calendar</h2>
              <p>Keep an eye on the next project milestones.</p>
            </div>
            <button className="text-btn" onClick={() => navigate("projects")}>View projects</button>
          </div>
          {upcomingDeadlines.length ? (
            <div className="deadline-list">
              {upcomingDeadlines.map((project) => (
                <button key={project.id} onClick={() => openProject(project.id)}>
                  <i>{new Date(project.deadline).toLocaleDateString(undefined, { month: "short" }).toUpperCase()}<b>{new Date(project.deadline).getDate()}</b></i>
                  <span><b>{project.name}</b><small>{project.client_name || "No client added"} · {dueText(project.deadline)}</small></span>
                  <em>→</em>
                </button>
              ))}
            </div>
          ) : (
            <div className="empty compact-empty"><b>No upcoming deadlines</b><span>Add a completion date to a project to see it here.</span></div>
          )}
        </section>

        <section className="panel projects-panel">
          <div className="section-head">
            <div>
              <small>ALL PROJECTS</small>
              <h2>Your project workspace</h2>
            </div>
            {projects.length > 0 && <span className="project-count">{projects.length} active</span>}
          </div>
          {projects.length ? (
            <div className="overview-list">
              {projects.map((project, index) => (
                <article key={project.id} className="overview-item animated-project" style={{ "--item-index": index }}>
                  <button className="overview-main" onClick={() => openProject(project.id)}>
                    <i style={{ background: project.color || projectIconColor(project.id) }}>{project.icon || project.name?.charAt(0).toUpperCase() || "P"}</i>
                    <span><b>{project.name}</b><small>{project.client_name || "No client"} · {dueText(project.deadline)}</small></span>
                  </button>
                  <span className={`overview-status ${project.status}`}>{project.status.replace("_", " ")}</span>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty compact-empty"><b>No projects yet</b><span>Create your first project to start organising requirements.</span></div>
          )}
        </section>
        </>}
      </section>
 {showCreate && (
        <Modal
          title=""
          onClose={() => {
            if (!creating) setShowCreate(false);
          }}
        >
          <div className="cp-modal-header">
            <div className="cp-modal-header-left">
              <div className="cp-modal-icon" aria-hidden="true">
                ✦
              </div>
              <div>
                <h2 className="cp-modal-title">Plan a new project</h2>
                <p className="cp-modal-subtitle">
                  Define your project scope to kickstart your software requirements.
                </p>
              </div>
            </div>
          </div>

          {creating ? (
            <div className="cp-loading-wrap">
              <div className="cp-spinner-lg" aria-hidden="true" />
              <h3 className="cp-loading-title">Creating your project...</h3>
              <p className="cp-loading-subtitle">
                Setting up your workspace and starter questions...
              </p>

              <div className="cp-progress-track">
                <div
                  className="cp-progress-fill"
                  style={{
                    width:
                      createStep === 1
                        ? "33%"
                        : createStep === 2
                        ? "66%"
                        : "100%",
                  }}
                />
              </div>

              <ul className="cp-step-list">
                <li
                  className={`cp-step-item ${
                    createStep > 1 ? "done" : createStep === 1 ? "active" : ""
                  }`}
                >
                  <span className="cp-step-indicator">
                    {createStep > 1 ? "✓" : ""}
                  </span>
                  <span>Saving project details</span>
                </li>

                <li
                  className={`cp-step-item ${
                    createStep > 2 ? "done" : createStep === 2 ? "active" : ""
                  }`}
                >
                  <span className="cp-step-indicator">
                    {createStep > 2 ? "✓" : ""}
                  </span>
                  <span>Generating starter questions</span>
                </li>

                <li
                  className={`cp-step-item ${createStep === 3 ? "active" : ""}`}
                >
                  <span className="cp-step-indicator" />
                  <span>Preparing SRS workspace</span>
                </li>
              </ul>

              <button className="cp-btn-loading" type="button" disabled>
                <span className="cp-spinner-sm" aria-hidden="true" />
                <span>Creating project...</span>
              </button>
            </div>
          ) : (
            <form className="cp-form" onSubmit={create}>
              <label className="cp-field">
                <span className="cp-label">Project name</span>
                <div className="cp-input-wrap">
                  <span className="cp-input-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
                    </svg>
                  </span>
                  <input
                    required
                    maxLength="255"
                    placeholder="e.g., E-Commerce Delivery Platform"
                    value={form.name}
                    onChange={(event) =>
                      setForm({ ...form, name: event.target.value })
                    }
                  />
                </div>
              </label>

              <label className="cp-field">
                <span className="cp-label">
                  Client / Company <small>(Optional)</small>
                </span>
                <div className="cp-input-wrap">
                  <span className="cp-input-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="2" y="7" width="20" height="14" rx="2" />
                      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                    </svg>
                  </span>
                  <input
                    maxLength="150"
                    placeholder="e.g., Acme Corp or internal team"
                    value={form.client_name}
                    onChange={(event) =>
                      setForm({ ...form, client_name: event.target.value })
                    }
                  />
                </div>
              </label>

              <div className="cp-row-2">
                <label className="cp-field">
                  <span className="cp-label">
                    Target completion date <small>(Optional)</small>
                  </span>
                  <div className="cp-input-wrap">
                    <input
                      type="date"
                      min={new Date().toISOString().slice(0, 10)}
                      value={form.deadline}
                      onChange={(event) =>
                        setForm({ ...form, deadline: event.target.value })
                      }
                    />
                  </div>
                </label>

                <label className="cp-field">
                  <span className="cp-label">Project type</span>
                  <div className="cp-input-wrap">
                    <select
                      value={form.projectType}
                      onChange={(event) =>
                        setForm({ ...form, projectType: event.target.value })
                      }
                    >
                      <option>Web application</option>
                      <option>Mobile application</option>
                      <option>Business portal</option>
                      <option>E-commerce store</option>
                      <option>Internal tool</option>
                    </select>
                  </div>
                </label>
              </div>

              <label className="cp-field">
                <span className="cp-label">What are you building?</span>
                <textarea
                  required
                  rows="4"
                  placeholder="Describe the core purpose, target users, key features, and what this software needs to do..."
                  value={form.clientIdea}
                  onChange={(event) =>
                    setForm({ ...form, clientIdea: event.target.value })
                  }
                />
                <span className="cp-char-hint">Be as detailed as you like</span>
              </label>

              <div className="cp-info-banner">
                <span className="cp-info-icon" aria-hidden="true">✦</span>
                <span>
                  After creation, AI will generate guided starter questions about
                  users, access, goals, and sensitive data.
                </span>
              </div>

              <button className="cp-submit-btn" type="submit">
                Create project →
              </button>
            </form>
          )}
        </Modal>
      )}
          </Layout>
  );
}
function DocumentDeliveryTools({ document, project }) {
  const [message, setMessage] = useState("");
  const [driveLink, setDriveLink] = useState("");
  const [versions, setVersions] = useState([]);
  const [showVersions, setShowVersions] = useState(false);

  const content = document?.content?.text || "";
  const words = content.trim().split(/\s+/).filter(Boolean).length;

  const share = async () => {
    if (!document) {
      return setMessage("Save an SRS before creating a review link.");
    }

    try {
      const result = await api(`/api/documents/${document.id}/share`, {
        method: "POST"
      });

      await navigator.clipboard.writeText(result.url);
      setMessage("Read-only review link copied to clipboard.");
    } catch (error) {
      setMessage(error.message);
    }
  };
const exportToDrive = async () => {
  if (!document) {
    return setMessage("Save an SRS before exporting.");
  }

  try {
    setDriveLink("");
    setMessage("Uploading PDF to Google Drive...");

    const raw = await api(
      `/api/documents/${document.id}/export?format=pdf&destination=drive`
    );

    const result =
      raw instanceof Blob ? JSON.parse(await raw.text()) : raw;

    const link = result?.file?.webViewLink || "";
    setDriveLink(link);
    setMessage("PDF exported to Google Drive successfully.");
  } catch (error) {
    setMessage(error.message || "Failed to export PDF to Google Drive.");
  }
};
  const history = async () => {
    if (!document) return;

    if (showVersions) {
      return setShowVersions(false);
    }

    try {
      setVersions(await api(`/api/documents/${document.id}/versions`));
      setShowVersions(true);
    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <section className="panel padded document-delivery">
      <div className="section-head">
        <div>
          <small>DOCUMENT DELIVERY</small>
          <h2>Cover, contents and review</h2>
          <p>Prepare your SRS for a client-ready handoff.</p>
        </div>
      </div>

      <div className="delivery-grid">
        <div>
          <b>Cover page details</b>
          <span>{project.name} · {project.client_name || "Client not added"}</span>
          <span>Version {document?.version || 1} · {date(document?.updated_at || project.updated_at)}</span>
        </div>

        <div>
          <b>Table of contents</b>
          <span>Overview · Requirements · Acceptance criteria</span>
          <span>Risks · Assumptions · Exclusions</span>
        </div>

        <div>
          <b>Document insight</b>
          <span>
            {words.toLocaleString()} words · {words ? Math.max(1, Math.ceil(words / 200)) : 0} min read
          </span>
          <span>{document ? "Ready for export" : "Draft not created"}</span>
        </div>
      </div>

      <div className="actions">
        <button className="outline" onClick={share}>
          Share read-only link
        </button>

        <button className="outline" onClick={exportToDrive} disabled={!document}>
          Export PDF to Google Drive
        </button>

        <button className="outline" onClick={history} disabled={!document}>
          {showVersions ? "Hide comparison" : "Compare versions"}
        </button>

        <button className="outline" onClick={() => window.print()}>
          Print SRS
        </button>
      </div>
{message && (
  <div
    className={`delivery-status-banner ${
      driveLink || message.toLowerCase().includes("successfully")
        ? "is-success"
        : ""
    }`}
  >
    <span className="delivery-status-icon">
      {driveLink || message.toLowerCase().includes("successfully") ? "✓" : "ℹ"}
    </span>
    <span className="delivery-status-text">
      {message}
      {driveLink && (
        <a
          href={driveLink}
          target="_blank"
          rel="noopener noreferrer"
          className="delivery-status-link"
        >
          Open in Google Drive ↗
        </a>
      )}
    </span>
  </div>
)}
 {showVersions && (
        <div className="version-compare">
          <b>Version comparison</b>

          {versions.length ? (
            versions.map((version, index) => (
              <div key={version.id}>
                <span>
                  Version {version.version} · {date(version.created_at)}
                </span>
                <small>
                  {index === 0 ? "Current saved version" : "Earlier saved version"}
                </small>
              </div>
            ))
          ) : (
            <span>No previous versions to compare yet.</span>
          )}
        </div>
      )}
    </section>
  );
}
const emptyProjectPlan = () => ({ risks: [], assumptions: "", exclusions: "", approvalStatus: "draft", reviewerName: "", approvalNote: "", approvedAt: "" });

function ProjectGovernancePanel({ plan, onChange, onSave, busy }) {
  const [risk, setRisk] = useState({ title: "", impact: "Medium", probability: "Medium", mitigation: "" });
  const [showRiskForm, setShowRiskForm] = useState(false);

  const addRisk = (event) => {
    event.preventDefault();
    if (!risk.title.trim()) return;
    onChange({ ...plan, risks: [...(plan.risks || []), { ...risk, id: `${Date.now()}` }] });
    setRisk({ title: "", impact: "Medium", probability: "Medium", mitigation: "" });
    setShowRiskForm(false);
  };

  const removeRisk = (riskId) =>
    onChange({ ...plan, risks: (plan.risks || []).filter((item) => item.id !== riskId) });

  const setApproval = (approvalStatus) =>
    onChange({
      ...plan,
      approvalStatus,
      approvedAt: approvalStatus === "approved" ? new Date().toISOString() : "",
    });

  const approvalLabel =
    {
      draft: "Draft",
      waiting: "Waiting for client",
      changes_requested: "Changes requested",
      approved: "Approved",
    }[plan.approvalStatus] || "Draft";

  const approvalStatusClass = plan.approvalStatus || "draft";

  return (
    <section className="project-governance gov-v2">
      <div className="governance-grid gov-v2-grid">
        {/* LEFT CARD: Risks, assumptions & exclusions */}
        <section className="panel padded risk-register gov-card">
          <div className="gov-card-head">
            <div>
              <small className="gov-eyebrow">PROJECT SAFEGUARDS</small>
              <h2 className="gov-title">
                <span className="gov-title-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </span>
                Risks, assumptions & exclusions
              </h2>
              <p className="gov-subtitle">
                Capture decisions that protect the scope before development begins.
              </p>
            </div>
            <button
              type="button"
              className="gov-add-risk-btn"
              onClick={() => setShowRiskForm(!showRiskForm)}
            >
              {showRiskForm ? "Close" : "＋ Add risk"}
            </button>
          </div>

          {showRiskForm && (
            <form className="risk-form" onSubmit={addRisk}>
              <label>
                Risk title
                <input
                  required
                  value={risk.title}
                  placeholder="For example: Payment gateway approval delay"
                  onChange={(event) => setRisk({ ...risk, title: event.target.value })}
                />
              </label>
              <label>
                Impact
                <select
                  value={risk.impact}
                  onChange={(event) => setRisk({ ...risk, impact: event.target.value })}
                >
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                </select>
              </label>
              <label>
                Probability
                <select
                  value={risk.probability}
                  onChange={(event) => setRisk({ ...risk, probability: event.target.value })}
                >
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                </select>
              </label>
              <label className="wide">
                Mitigation plan
                <textarea
                  rows="2"
                  value={risk.mitigation}
                  placeholder="How will the team reduce this risk?"
                  onChange={(event) => setRisk({ ...risk, mitigation: event.target.value })}
                />
              </label>
              <button className="primary-btn">Add risk</button>
            </form>
          )}

          {plan.risks?.length ? (
            <div className="risk-list">
              {plan.risks.map((item) => (
                <article key={item.id}>
                  <div>
                    <b>{item.title}</b>
                    <small>
                      <span className={`risk-tag ${item.impact.toLowerCase()}`}>
                        {item.impact} impact
                      </span>{" "}
                      · {item.probability} probability
                    </small>
                    {item.mitigation && <p>Mitigation: {item.mitigation}</p>}
                  </div>
                  <button className="text-btn" onClick={() => removeRisk(item.id)}>
                    Remove
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="gov-empty-box">
              <span className="gov-empty-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </span>
              <strong>No risks recorded yet</strong>
              <span>Add risks early to prevent scope surprises</span>
            </div>
          )}

          <label className="gov-field">
            <span className="gov-field-label">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26A7 7 0 0 0 12 2z" />
              </svg>
              Assumptions
            </span>
            <textarea
              rows="3"
              value={plan.assumptions}
              placeholder="What must be true for this project to succeed?"
              onChange={(event) => onChange({ ...plan, assumptions: event.target.value })}
            />
          </label>

          <label className="gov-field">
            <span className="gov-field-label">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
              </svg>
              Exclusions / out of scope
            </span>
            <textarea
              rows="3"
              value={plan.exclusions}
              placeholder="What is intentionally not included in this project?"
              onChange={(event) => onChange({ ...plan, exclusions: event.target.value })}
            />
          </label>
        </section>

        {/* RIGHT CARD: Client approval */}
        <section className="panel padded approval-card gov-card">
          <div className="gov-approval-head">
            <div>
              <small className="gov-eyebrow">CLIENT APPROVAL</small>
              <h2 className="gov-title">Client approval</h2>
            </div>
            <span className={`gov-status-pill ${approvalStatusClass}`}>
              <i />
              {approvalLabel}
            </span>
          </div>
          <p className="gov-subtitle">
            Record the client’s review outcome and keep a clear decision trail.
          </p>

          <label className="gov-field">
            <span className="gov-field-label">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              Client / reviewer name
            </span>
            <input
              value={plan.reviewerName}
              placeholder="Name of reviewer"
              onChange={(event) => onChange({ ...plan, reviewerName: event.target.value })}
            />
          </label>

          <label className="gov-field">
            <span className="gov-field-label">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              Review note
            </span>
            <textarea
              rows="4"
              value={plan.approvalNote}
              placeholder="Optional note, feedback, or approval reference"
              onChange={(event) => onChange({ ...plan, approvalNote: event.target.value })}
            />
          </label>

          <div className="gov-approval-row">
            <button
              type="button"
              className="gov-outline-btn"
              onClick={() => setApproval("waiting")}
            >
              Request review
            </button>
            <button
              type="button"
              className="gov-outline-btn"
              onClick={() => setApproval("changes_requested")}
            >
              Changes requested
            </button>
          </div>

          <button
            type="button"
            className="gov-approve-btn"
            onClick={() => setApproval("approved")}
          >
            ✓ Mark approved
          </button>

          {plan.approvedAt && (
            <small className="approval-date">Approved {date(plan.approvedAt)}</small>
          )}

          <div className="gov-divider" />

          <button
            type="button"
            className="gov-save-btn"
            onClick={() => onSave(plan)}
            disabled={Boolean(busy)}
          >
            {busy === "plan" ? "Saving…" : "Save governance details"}
          </button>
        </section>
      </div>
    </section>
  );
}
function ProjectManagementPanel(props) {
  const latest = props.project.srs_documents?.[0];
  const [plan, setPlan] = useState(latest?.content?.projectPlan || emptyProjectPlan());
  useEffect(() => setPlan(props.project.srs_documents?.[0]?.content?.projectPlan || emptyProjectPlan()), [props.project.id, latest?.id]);
  const savePlan = async (nextPlan) => {
    try {
      const content = { ...(latest?.content || {}), text: latest?.content?.text || "", projectPlan: nextPlan };
      await (latest ? api(`/api/documents/${latest.id}`, { method: "PATCH", body: JSON.stringify({ content }) }) : api(`/api/projects/${props.project.id}/documents`, { method: "POST", body: JSON.stringify({ title: "Software Requirements Specification", content }) }));
      if (nextPlan.approvalStatus === "approved" && props.project.status !== "complete") await api(`/api/projects/${props.project.id}`, { method: "PATCH", body: JSON.stringify({ name: props.project.name, clientIdea: props.project.client_idea, status: "complete" }) });
      window.location.reload();
    } catch (error) { window.alert(error.message); }
  };
  return <><DocumentDeliveryTools document={latest} project={props.project} /><ProjectManagementContent {...props} /><ProjectGovernancePanel plan={plan} onChange={setPlan} onSave={savePlan} busy={props.busy} /></>;
}
function ProjectManagementContent({ project, document, onEdit, onApprove, onFavorite, onDuplicate, onArchive, onActivity, onAddQuestion, activity, busy }) {
 const [reqForm, setReqForm] = useState({
    title: "",
    type: "Functional",
    priority: "Medium",
    status: "Planned",
    description: "",
    acceptanceCriteria: "",
  });
  const [showReqForm, setShowReqForm] = useState(false);
  const [calendarBusy, setCalendarBusy] = useState(false);
  

  const syncCalendar = async () => {
    setCalendarBusy(true);
    setFeedback("");

    try {
      const result = await api(`/api/projects/${project.id}/calendar`, {
        method: "POST"
      });

      setFeedback(result.message);

   if (result.event?.htmlLink) {
  window.open(result.event.htmlLink, "_blank", "noopener,noreferrer");
}
    } catch (error) {
      setFeedback(error.message);
    } finally {
      setCalendarBusy(false);
    }
  };
  const deadline = project.deadline ? new Date(project.deadline).toLocaleDateString(undefined, { dateStyle: "medium" }) : "Not set";
  const requirements = project.project_requirements || [];
  const [showRequirements, setShowRequirements] = useState(false); const [localRequirements, setLocalRequirements] = useState(requirements); const [requirement, setRequirement] = useState({ title: "", description: "", type: "Functional", priority: "Medium", status: "Planned", acceptance_criteria: "" }); const [addingRequirement, setAddingRequirement] = useState(false); const [feedback, setFeedback] = useState("");
  useEffect(() => setLocalRequirements(requirements), [project.id, requirements.length]);
  const answered = (project.clarification_questions || []).filter((question) => question.answer).length;
  const checks = [{ label: "Client added", complete: Boolean(project.client_name) }, { label: "Deadline set", complete: Boolean(project.deadline) }, { label: "Questions answered", complete: answered > 0 }, { label: "SRS created", complete: Boolean(project.srs_documents?.length) }, { label: "Approved", complete: project.status === "complete" }];
  const score = checks.filter((check) => check.complete).length * 20;
  const days = project.deadline ? Math.ceil((new Date(project.deadline).getTime() - Date.now()) / 86400000) : null;
  const deadlineWarning = days === null ? "Set a target date to keep the project on track." : days < 0 ? `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} overdue` : days === 0 ? "Due today" : days <= 3 ? `${days} day${days === 1 ? "" : "s"} remaining` : `Due in ${days} days`;
  const addRequirement = async (event) => { event.preventDefault(); setAddingRequirement(true); try { const saved = await api(`/api/projects/${project.id}/requirements`, { method: "POST", body: JSON.stringify(requirement) }); setLocalRequirements([...localRequirements, saved]); setRequirement({ title: "", description: "", type: "Functional", priority: "Medium", status: "Planned", acceptance_criteria: "" }); setFeedback(`${saved.code} added to requirements.`); } catch (error) { setFeedback(error.message); } finally { setAddingRequirement(false); } };
  const copySrs = async () => { const text = project.srs_documents?.[0]?.content?.text || ""; if (!text) return setFeedback("Create or save an SRS before copying it."); try { await navigator.clipboard.writeText(text); setFeedback("SRS copied to your clipboard."); } catch { setFeedback("Copy failed. Please select the SRS text manually."); } };
  const wordCount = (project.srs_documents?.[0]?.content?.text || "").trim().split(/\s+/).filter(Boolean).length;
  return <><section className="project-intelligence"><article className="panel health-card"><div className="health-score"><strong>{score}</strong><span>/100</span></div><div><small>PROJECT HEALTH</small><h2>{score === 100 ? "Ready to deliver" : score >= 60 ? "Nearly ready" : "Needs more detail"}</h2><p>Complete the remaining items to strengthen the project plan.</p></div><div className="health-checks">{checks.map((check) => <span className={check.complete ? "done" : ""} key={check.label}>{check.complete ? "✓" : "○"} {check.label}</span>)}</div></article><article className={`panel deadline-card ${days !== null && days <= 3 ? "urgent" : ""}`}><small>DELIVERY DATE</small><h2>{deadline}</h2><p>{deadlineWarning}</p><button className="text-btn" onClick={onEdit}>Change deadline</button>
<button
  className="text-btn"
  onClick={syncCalendar}
  disabled={calendarBusy || !project.deadline}
>
  {calendarBusy ? "Syncing…" : "Add to Google Calendar"}
</button></article><article className="panel document-tools"><small>DOCUMENT TOOLS</small><h2>{wordCount.toLocaleString()} words</h2><p>{wordCount ? `${Math.max(1, Math.ceil(wordCount / 200))} min read` : "Start your SRS draft"}</p><div><button className="text-btn" onClick={copySrs}>Copy SRS</button><button className="text-btn" onClick={() => window.print()}>Print</button></div></article></section>{feedback && <div className="message notice">{feedback}</div>}<section className="panel project-management"><div className="project-management-main"><div><small>PROJECT CONTROL CENTER</small><h2>Manage project details</h2><p>Client: <b>{project.client_name || "Not added"}</b> · Deadline: <b>{deadline}</b></p></div><div className="project-meta"><span><b>Created</b>{date(project.created_at)}</span><span><b>Last updated</b>{date(project.updated_at)}</span><span><b>Status</b>{project.status === "complete" ? "Approved" : project.status.replace("_", " ")}</span></div></div><div className="project-control-actions"><button className="outline" onClick={onEdit} disabled={Boolean(busy)}>Edit details</button><button className="outline" onClick={onFavorite} disabled={Boolean(busy)}>{project.is_favorite ? "★ Favorited" : "☆ Favorite"}</button><button className="outline" onClick={onDuplicate} disabled={Boolean(busy)}>Duplicate</button><button className="outline" onClick={onActivity} disabled={Boolean(busy)}>Activity</button>{project.status !== "complete" && <button className="primary-btn" onClick={onApprove} disabled={Boolean(busy)}>✓ Mark approved</button>}<button className="text-btn archive-btn" onClick={onArchive} disabled={Boolean(busy)}>Archive project</button></div></section><section className="panel padded req-card">
  <div className="req-head">
    <div className="req-head-left">
      <span className="req-head-icon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      </span>
      <div>
        <small className="req-eyebrow">REQUIREMENTS REGISTER</small>
        <h2 className="req-title">Manual requirements</h2>
        <p className="req-subtitle">Add feature requirements without using AI.</p>
      </div>
    </div>

    <button
      type="button"
      className="req-toggle-btn"
      onClick={() => setShowReqForm(!showReqForm)}
    >
      {showReqForm ? "✕ Close" : "＋ Add requirement"}
    </button>
  </div>

  {showReqForm && (
    <form className="req-form" onSubmit={addRequirement}>
      <div className="req-row-top">
        <label className="req-field req-title-field">
          <span className="req-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <line x1="3" y1="6" x2="3.01" y2="6" />
              <line x1="3" y1="12" x2="3.01" y2="12" />
              <line x1="3" y1="18" x2="3.01" y2="18" />
            </svg>
            Requirement title
          </span>
          <input
            required
            placeholder="For example: Users can reset their password"
            value={reqForm.title}
            onChange={(event) =>
              setReqForm({ ...reqForm, title: event.target.value })
            }
          />
        </label>

        <label className="req-field">
          <span className="req-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
            Type
          </span>
          <select
            value={reqForm.type}
            onChange={(event) =>
              setReqForm({ ...reqForm, type: event.target.value })
            }
          >
            <option>Functional</option>
            <option>Non-functional</option>
            <option>Security</option>
            <option>Performance</option>
          </select>
        </label>

        <label className="req-field">
          <span className="req-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
              <line x1="4" y1="22" x2="4" y2="15" />
            </svg>
            Priority
          </span>
          <select
            value={reqForm.priority}
            onChange={(event) =>
              setReqForm({ ...reqForm, priority: event.target.value })
            }
          >
            <option>Low</option>
            <option>Medium</option>
            <option>High</option>
          </select>
        </label>

        <label className="req-field">
          <span className="req-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            Status
          </span>
          <select
            value={reqForm.status}
            onChange={(event) =>
              setReqForm({ ...reqForm, status: event.target.value })
            }
          >
            <option>Planned</option>
            <option>In progress</option>
            <option>Done</option>
          </select>
        </label>
      </div>

      <div className="req-row-2">
        <label className="req-field">
          <span className="req-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="8" y1="13" x2="16" y2="13" />
              <line x1="8" y1="17" x2="13" y2="17" />
            </svg>
            Description
          </span>
          <textarea
            rows="3"
            placeholder="Describe the feature functionality, target user, and core behavior..."
            value={reqForm.description}
            onChange={(event) =>
              setReqForm({ ...reqForm, description: event.target.value })
            }
          />
        </label>

        <label className="req-field">
          <span className="req-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Acceptance criteria
          </span>
          <textarea
            rows="3"
            placeholder="How do we know this feature works? (e.g., given user enters email, they receive reset link)"
            value={reqForm.acceptanceCriteria}
            onChange={(event) =>
              setReqForm({ ...reqForm, acceptanceCriteria: event.target.value })
            }
          />
        </label>
      </div>

      <div className="req-form-actions">
        <button
          type="button"
          className="req-cancel-btn"
          onClick={() => setShowReqForm(false)}
        >
          Cancel
        </button>
        <button type="submit" className="req-submit-btn">
          ＋ Add requirement
        </button>
      </div>
    </form>
  )}

  {requirements?.length ? (
    <div className="req-list">
      {requirements.map((item) => (
        <article className="req-item" key={item.id}>
          <div>
            <b>{item.title}</b>
            <small>
              {item.type} · {item.priority} · {item.status}
            </small>
            {item.description && <p>{item.description}</p>}
          </div>
          <button
            type="button"
            className="text-btn"
            onClick={() => removeRequirement(item.id)}
          >
            Remove
          </button>
        </article>
      ))}
    </div>
  ) : (
    <div className="req-empty-box">
      <span className="req-empty-icon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      </span>
      <div>
        <strong>No manual requirements yet</strong>
        <span>Add your first manual requirement to build out the feature register.</span>
      </div>
    </div>
  )}
</section>
{activity && <section className="panel padded activity-panel"><div className="section-head"><div><small>RECENT ACTIVITY</small><h2>Project timeline</h2></div><button className="text-btn" onClick={onActivity}>Hide</button></div>{activity.length ? <div className="activity-list">{activity.map((item) => <div key={item.id}><i>•</i><span><b>{item.detail || item.action}</b><small>{date(item.created_at)}</small></span></div>)}</div> : <div className="empty">No project activity recorded yet.</div>}</section>}</>;
}
const MAX_SRS_GENERATIONS = 3;
const srsLimitKey = (user) =>
  `srs-ai-gen-count:${String(user?.id || user?.email || "account").trim().toLowerCase()}`;
function Project({ user, id, navigate, logout }) {
  const [showHistory, setShowHistory] = useState(false);
  const [project, setProject] = useState(null); const [draft, setDraft] = useState(""); const [answers, setAnswers] = useState({}); const [versions, setVersions] = useState([]); const [exports, setExports] = useState([]); const [note, setNote] = useState(""); const [showRemovePhotoModal, setShowRemovePhotoModal] = useState(false); const [busy, setBusy] = useState(false); const [srsProgress, setSrsProgress] = useState(0); const [projectProgress, setProjectProgress] = useState(0); const [deleteProgress, setDeleteProgress] = useState(0); const [showManage, setShowManage] = useState(false); const [activity, setActivity] = useState(null); const [manageForm, setManageForm] = useState({}); const [plan, setPlan] = useState(emptyProjectPlan());  const srsLimitKey = `srs-ai-gen-count:${String(user?.id || user?.email || "account").toLowerCase()}`;
  const [srsCount, setSrsCount] = useState(() => Number(localStorage.getItem(srsLimitKey) || 0) || 0);
  const srsLimitReached = srsCount >= 3;
  const load = useCallback(async () => {
  setProjectProgress(10);

  const progressTimer = window.setInterval(() => {
    setProjectProgress((value) => {
      if (value >= 90) return value;
      if (value < 40) return 40;
      if (value < 70) return 70;
      return 90;
    });
  }, 400);

  try {
    const value = await api(`/api/projects/${id}`);

    setProjectProgress(70);

    const projectExports = await api(`/api/projects/${id}/exports`);

    setProjectProgress(100);

    await new Promise((resolve) => window.setTimeout(resolve, 400));

    setProject(value);
    setDraft(value.srs_documents?.[0]?.content?.text || "");
    setPlan(value.srs_documents?.[0]?.content?.projectPlan || emptyProjectPlan());
    setExports(projectExports);
  } finally {
    window.clearInterval(progressTimer);
  }
}, [id]);
  useEffect(() => { load().catch((err) => setNote(err.message)); }, [load]);
  if (!project) return <Layout user={user} page="project" navigate={navigate} logout={logout}><div className="content"><GenerateLoader
  label={`Opening your project...`}
  detail="Loading your requirements workspace…"
  progress={projectProgress}
/></div></Layout>;
  const latest = project.srs_documents?.[0];
  const save = async () => { setBusy("save"); try { await (latest ? api(`/api/documents/${latest.id}`, { method: "PATCH", body: JSON.stringify({ content: { ...(latest.content || {}), text: draft, projectPlan: plan } }) }) : api(`/api/projects/${id}/documents`, { method: "POST", body: JSON.stringify({ title: "Software Requirements Specification", content: { text: draft, projectPlan: plan } }) })); setNote("SRS draft saved."); await load(); } catch (err) { setNote(err.message); } finally { setBusy(false); } };
  const saveProjectPlan = async (nextPlan) => { setBusy("plan"); try { const savedContent = { ...(latest?.content || {}), text: draft, projectPlan: nextPlan }; await (latest ? api(`/api/documents/${latest.id}`, { method: "PATCH", body: JSON.stringify({ content: savedContent }) }) : api(`/api/projects/${id}/documents`, { method: "POST", body: JSON.stringify({ title: "Software Requirements Specification", content: savedContent }) })); if (nextPlan.approvalStatus === "approved" && project.status !== "complete") await api(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify({ name: project.name, clientIdea: project.client_idea, status: "complete" }) }); setNote("Governance details saved."); await load(); } catch (err) { setNote(err.message); } finally { setBusy(false); } };
  const saveAnswer = async (questionId, answer = answers[questionId], selectedChoices) => { setBusy(`answer-${questionId}`); try { await api(`/api/questions/${questionId}`, { method: "PATCH", body: JSON.stringify({ answer, ...(selectedChoices ? { selected_choices: selectedChoices } : {}) }) }); setNote("Answer saved."); await load(); } catch (err) { setNote(err.message); } finally { setBusy(false); } };
  const generate = async (kind) => {
  if (kind === "srs" && srsLimitReached) {
    setNote(
      "Generation limit reached: Each account can generate up to 3 SRS documents. You can still view, edit, and export your existing documents anytime."
    );
    return;
  }

  setBusy(kind);

  if (kind === "srs") {
    setSrsProgress(10);

    const progressTimer = window.setInterval(() => {
      setSrsProgress((value) => {
        if (value >= 90) return value;
        if (value < 40) return 40;
        if (value < 70) return 70;
        return 90;
      });
    }, 1200);

    try {
      const generated = await api(`/api/projects/${id}/ai/${kind}`, {
        method: "POST"
      });
      setSrsProgress(100);

      setNote(
        "Simple SRS generated with user features, developer notes, time, and cost estimates."
      );

      await load();

      // 👇 PASTE THOSE 3 LINES RIGHT HERE 👇
      const nextCount = Math.min(3, srsCount + 1);
      setSrsCount(nextCount);
      localStorage.setItem(srsLimitKey, String(nextCount));
      // 👆 ------------------------- 👆

      setDraft(generated.content?.text || "");
      await new Promise((resolve) => window.setTimeout(resolve, 500));
    } catch (err) {
      setNote(err.message);
    } finally {
      window.clearInterval(progressTimer);
      setBusy(false);
      setSrsProgress(0);
    }

    return;
  }
    try {
    await api(`/api/projects/${id}/ai/${kind}`, {
      method: "POST"
    });

    setNote(
      "Questions generated. Answer them before generating the final SRS."
    );

    await load();
  } catch (err) {
    setNote(err.message);
  } finally {
    setBusy(false);
  }
};

  const showVersions = async () => {
    if (!latest) return;

    if (showHistory) {
      setShowHistory(false);
      return;
    }

    setBusy("history");
    try {
      setVersions(await api(`/api/documents/${latest.id}/versions`));
      setShowHistory(true);
    } finally {
      setBusy(false);
    }
  };
  const restore = async (version) => { setBusy(`restore-${version}`); try { await api(`/api/documents/${latest.id}/versions/${version}/restore`, { method: "POST" }); setVersions([]); setNote(`Version ${version} restored as a new current version.`); await load(); } finally { setBusy(false); } };
  const download = async (format) => { if (!latest) return setNote("Save an SRS before exporting."); setBusy(`export-${format}`); try { const blob = await api(`/api/documents/${latest.id}/export?format=${format}`); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `${project.name}-srs.${format}`; link.click(); URL.revokeObjectURL(link.href); setNote(`${format.toUpperCase()} download started.`); setExports(await api(`/api/projects/${id}/exports`)); } finally { setBusy(false); } };
  const removeProject = async () => { if (!window.confirm(`Delete "${project.name}" and all of its SRS history permanently?`)) return; setBusy("delete"); setDeleteProgress(8); const timer = window.setInterval(() => setDeleteProgress((value) => Math.min(value + Math.ceil((92 - value) / 5), 92)), 180); try { await api(`/api/projects/${id}`, { method: "DELETE" }); setDeleteProgress(100); await new Promise((resolve) => window.setTimeout(resolve, 450)); navigate("dashboard"); } catch (err) { setNote(err.message); } finally { window.clearInterval(timer); setBusy(false); setDeleteProgress(0); } };
  const openManage = () => { setManageForm({ name: project.name, clientIdea: project.client_idea, client_name: project.client_name || "", deadline: project.deadline ? new Date(project.deadline).toISOString().slice(0, 10) : "", notes: project.notes || "", status: project.status, color: project.color || "", icon: project.icon || "" }); setShowManage(true); };
  const updateProject = async (event) => { event.preventDefault(); setBusy("project-update"); try { await api(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify({ ...manageForm, deadline: manageForm.deadline || null }) }); setShowManage(false); setNote("Project details updated."); await load(); } catch (err) { setNote(err.message); } finally { setBusy(false); } };
  const approveProject = async () => { setBusy("approve"); try { await api(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify({ name: project.name, clientIdea: project.client_idea, status: "complete" }) }); setNote("Project marked as approved."); await load(); } catch (err) { setNote(err.message); } finally { setBusy(false); } };
  const favoriteProject = async () => { setBusy("favorite"); try { const updated = await api(`/api/projects/${id}/favorite`, { method: "POST" }); setNote(updated.is_favorite ? "Project added to favorites." : "Project removed from favorites."); await load(); } catch (err) { setNote(err.message); } finally { setBusy(false); } };
  const duplicateProject = async () => { setBusy("duplicate"); try { const copy = await api(`/api/projects/${id}/duplicate`, { method: "POST" }); navigate("project", copy.id); } catch (err) { setNote(err.message); } finally { setBusy(false); } };
  const archiveProject = async () => { if (!window.confirm("Archive this project? You can keep its documents without showing it in active work.")) return; setBusy("archive"); try { await api(`/api/projects/${id}/archive`, { method: "POST" }); navigate("dashboard"); } catch (err) { setNote(err.message); } finally { setBusy(false); } };
  const toggleActivity = async () => { if (activity) return setActivity(null); setBusy("activity"); try { setActivity(await api(`/api/projects/${id}/activity`)); } catch (err) { setNote(err.message); } finally { setBusy(false); } };
return (
    <Layout user={user} page="project" navigate={navigate} logout={logout}>
      <section className="content">
        <div className="breadcrumb">
          <button onClick={() => navigate("dashboard")}>Projects</button> / <b>{project.name}</b>
        </div>
        <div className="welcome">
          <div>
            <small>ACTIVE PROJECT</small>
            <h1>{project.name}</h1>
            <p>{project.client_idea}</p>
          </div>
    <div className="proj-actions-v2">
            <button
              className="proj-btn-ask"
              type="button"
              onClick={() => generate("questions")}
              disabled={Boolean(busy)}
            >
              <span aria-hidden="true">✦</span> Ask AI
            </button>

            <div className="proj-gen-wrap">
              <button
                className="proj-btn-gen"
                type="button"
                onClick={() => generate("srs")}
                disabled={Boolean(busy)}
              >
                {busy === "srs" ? `Generating SRS... ${srsProgress}%` : "✦ Generate SRS"}
              </button>
              <span className={`proj-limit-pill ${srsLimitReached ? "reached" : ""}`}>
                {srsLimitReached ? "3 / 3 used · Limit reached" : `${srsCount} / 3 used`}
              </span>
            </div>

            <button
              className="proj-btn-back"
              type="button"
              onClick={() => navigate("dashboard")}
              disabled={Boolean(busy)}
            >
              ← Back
            </button>

            <button
              className="proj-btn-delete"
              type="button"
              onClick={removeProject}
              disabled={Boolean(busy)}
            >
              {busy === "delete" ? (
                <InlineLoader>Deleting…</InlineLoader>
              ) : (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6M14 11v6" />
                    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                  </svg>
                  Delete project
                </>
              )}
            </button>
          </div>
        </div>
        {note && <div className="message notice">{note}</div>}
        {busy === "questions" && (
          <GenerateLoader
            label="Creating clarification questions"
            detail="Finding the details that matter most…"
          />
        )}
        {busy === "delete" && (
          <GenerateLoader
            label="Deleting your project"
            detail="Removing the project, SRS versions, and exports safely…"
            progress={deleteProgress}
          />
        )}
          <div className="project-grid srs-workspace-v2">
          {/* LEFT CARD: Clarification questions */}
          <section className="panel padded appearance-settings-card sw-card">
            <div className="sw-card-head">
              <div className="sw-head-left">
                <span className="sw-head-icon" aria-hidden="true">
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                </span>
                <div>
                  <small className="sw-eyebrow">AI DISCOVERY</small>
                  <h2 className="sw-title">Clarification questions</h2>
                </div>
              </div>
              <span className="sw-count-pill">
                {project.clarification_questions?.length || 0} Questions
              </span>
            </div>
            <p className="sw-subtitle">
              Answer these questions to help AI generate tailored requirements.
            </p>

            {project.clarification_questions?.length ? (
              <div className="sw-q-list">
                {project.clarification_questions.map((q, index) => (
                  <article className="sw-q-card" key={q.id}>
                    <i className="sw-q-num">{index + 1}</i>
                    <div className="sw-q-body">
                      <b className="sw-q-text">{q.question}</b>
                      <QuestionAnswer
                        question={q}
                        value={answers[q.id] || ""}
                        onChange={(answer) => setAnswers({ ...answers, [q.id]: answer })}
                        onSave={(answer, selectedChoices) => saveAnswer(q.id, answer, selectedChoices)}
                        busy={busy === `answer-${q.id}`}
                      />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty">No clarification questions yet. Use Ask AI to generate them.</div>
            )}
          </section>

          {/* RIGHT CARD: Current SRS */}
          <section className="panel padded appearance-settings-card sw-card">
            <div className="sw-card-head">
              <div className="sw-head-left">
                <span className="sw-head-icon" aria-hidden="true">
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="8" y1="13" x2="16" y2="13" />
                    <line x1="8" y1="17" x2="13" y2="17" />
                  </svg>
                </span>
                <div>
                  <small className="sw-eyebrow">DOCUMENT WORKSPACE</small>
                  <h2 className="sw-title">
                    Current SRS{latest && <span className="sw-version-pill">  {latest.version}</span>}
                  </h2>
                </div>
              </div>
              <button
                className="sw-history-btn"
                type="button"
                onClick={showVersions}
                disabled={!latest || Boolean(busy)}
              >
                {busy === "history" ? <InlineLoader>Loading…</InlineLoader> : "History"}
              </button>
            </div>
            <p className="sw-subtitle">
              Simple explanation for users, clear instructions for developers, plus time and cost estimates.
            </p>

            <div className="sw-editor-shell">
              <div className="sw-editor-toolbar">
                <span className="sw-editor-label">{"</>"} Markdown Editor</span>
                <div className="sw-editor-hint">
                  <span>B</span>
                  <i>I</i>
                  <span>H1</span>
                  <span>H2</span>
                </div>
              </div>
              <textarea
                className="srs-editor sw-editor-textarea"
                rows="16"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Generate or write your SRS here…"
              />
            </div>

            <div className="sw-actions">
              <button className="sw-save-btn" onClick={save} disabled={Boolean(busy)}>
                {busy === "save" ? <InlineLoader>Saving…</InlineLoader> : "Save version"}
              </button>
              <button
                className="sw-export-btn"
                onClick={() => download("pdf")}
                disabled={!latest || Boolean(busy)}
              >
                {busy === "export-pdf" ? <InlineLoader>Exporting…</InlineLoader> : "Export PDF"}
              </button>
              <button
                className="sw-export-btn"
                onClick={() => download("docx")}
                disabled={!latest || Boolean(busy)}
              >
                {busy === "export-docx" ? <InlineLoader>Exporting…</InlineLoader> : "Export DOCX"}
              </button>
            </div>

      {showHistory && (
              <>
                {versions.length > 0 && (
                  <div className="version-list">
                    <b>Version history</b>
                    {versions.map((version) => (
                      <div key={version.id}>
                        <span>
                          Version {version.version} · {date(version.created_at)}
                        </span>
                        <button
                          className="text-btn"
                          onClick={() => restore(version.version)}
                          disabled={Boolean(busy)}
                        >
                          {busy === `restore-${version.version}` ? <InlineLoader>Restoring…</InlineLoader> : "Restore"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {exports.length > 0 && (
                  <div className="version-list">
                    <b>Export history</b>
                    {exports.map((item) => (
                      <div key={item.id}>
                        <span>
                          {item.format.toUpperCase()} · {date(item.created_at)}
                        </span>
                        <span>Downloaded</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
        <ProjectManagementPanel
          project={project}
          onEdit={openManage}
          onApprove={approveProject}
          onFavorite={favoriteProject}
          onDuplicate={duplicateProject}
          onArchive={archiveProject}
          onActivity={toggleActivity}
          activity={activity}
          busy={busy}
        />

            </section>
     {showManage && (
        <Modal
          title=""
          onClose={() => {
            if (busy !== "project-update") setShowManage(false);
          }}
        >
          <div className="cp-modal-header">
            <div className="cp-modal-header-left">
              <div className="cp-modal-icon" aria-hidden="true">
                ✦
              </div>
              <div>
                <h2 className="cp-modal-title">Edit project details</h2>
                <p className="cp-modal-subtitle">
                  Update your project information, timeline, and status.
                </p>
              </div>
            </div>
          </div>

          <form className="cp-form" onSubmit={updateProject}>
            <label className="cp-field">
              <span className="cp-label">Project name</span>
              <div className="cp-input-wrap">
                <span className="cp-input-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
                  </svg>
                </span>
                <input
                  required
                  maxLength="255"
                  value={manageForm.name || ""}
                  onChange={(event) =>
                    setManageForm({ ...manageForm, name: event.target.value })
                  }
                />
              </div>
            </label>

            <label className="cp-field">
              <span className="cp-label">
                Client name <small>(Optional)</small>
              </span>
              <div className="cp-input-wrap">
                <span className="cp-input-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="2" y="7" width="20" height="14" rx="2" />
                    <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                  </svg>
                </span>
                <input
                  maxLength="150"
                  placeholder="e.g., Acme Corp or internal team"
                  value={manageForm.client_name || ""}
                  onChange={(event) =>
                    setManageForm({ ...manageForm, client_name: event.target.value })
                  }
                />
              </div>
            </label>

            <div className="cp-row-2">
              <label className="cp-field">
                <span className="cp-label">Completion date</span>
                <div className="cp-input-wrap">
                  <input
                    type="date"
                    value={manageForm.deadline || ""}
                    onChange={(event) =>
                      setManageForm({ ...manageForm, deadline: event.target.value })
                    }
                  />
                </div>
              </label>

              <label className="cp-field">
                <span className="cp-label">Project status</span>
                <div className="cp-input-wrap">
                  <select
                    value={manageForm.status || "draft"}
                    onChange={(event) =>
                      setManageForm({ ...manageForm, status: event.target.value })
                    }
                  >
                    <option value="draft">Draft</option>
                    <option value="in_progress">In progress</option>
                    <option value="complete">Approved / complete</option>
                  </select>
                </div>
              </label>
            </div>

            <label className="cp-field">
              <span className="cp-label">Project description</span>
              <textarea
                required
                rows="3"
                value={manageForm.clientIdea || ""}
                onChange={(event) =>
                  setManageForm({ ...manageForm, clientIdea: event.target.value })
                }
              />
            </label>

            <label className="cp-field">
              <span className="cp-label">
                Private project notes <small>(Optional)</small>
              </span>
              <textarea
                rows="2"
                placeholder="Internal notes visible only to you..."
                value={manageForm.notes || ""}
                onChange={(event) =>
                  setManageForm({ ...manageForm, notes: event.target.value })
                }
              />
            </label>

            <button
              className="cp-submit-btn"
              type="submit"
              disabled={Boolean(busy)}
            >
              {busy === "project-update" ? "Saving project…" : "Save project changes"}
            </button>
          </form>
        </Modal>
      )}    
      </Layout>
  );
}

function Templates({ user, navigate, logout }) {
  const [templates, setTemplates] = useState([]); const [error, setError] = useState(""); useEffect(() => { api("/api/templates").then(setTemplates).catch((err) => setError(err.message)); }, []);
  const createFromTemplate = async (template) => { try { const project = await api("/api/projects", { method: "POST", body: JSON.stringify({ name: template.name, clientIdea: template.description, template }) }); navigate("project", project.id); } catch (err) { setError(err.message); } };
  return <Layout user={user} page="templates" navigate={navigate} logout={logout}><section className="content"><div className="welcome"><div><small>START FASTER</small><h1>Templates</h1><p>Start faster with pre-built SRS structures tailored to your project type.</p></div></div>{error && <div className="message error">{error}</div>}<div className="template-grid">{templates.map((template) => <article className="panel padded template-card" key={template.id}><i>✦</i><h2>{template.name}</h2><p>{template.description}</p><button className="primary-btn" onClick={() => createFromTemplate(template)}>Use template →</button></article>)}</div></section></Layout>;
}
function Settings({ user, setUser, navigate, logout }) {
  const [googleConnected, setGoogleConnected] = useState(false);
  const [connectedEmail, setConnectedEmail] = useState("");

  const handleConnectGoogle = () => {
    setGoogleConnected(true);
    setConnectedEmail("user@gmail.com");
  };

  const handleDisconnectGoogle = () => {
    setGoogleConnected(false);
    setConnectedEmail("");
  };
  const [googleEmail, setGoogleEmail] = useState("");
  const [googleJustConnected, setGoogleJustConnected] = useState(false);

  useEffect(() => {
    api("/api/me")
      .then((result) => {
        const connected = Boolean(result.google_connected);

        setGoogleConnected(connected);
        setGoogleEmail(result.google_email || "");

        const returningFromGoogle =
          sessionStorage.getItem("srs-google-connecting") === "true";

        if (connected && returningFromGoogle) {
          setGoogleJustConnected(true);
        }

        sessionStorage.removeItem("srs-google-connecting");
      })
      .catch((err) => {
        console.error("Google status check failed:", err);
      });
  }, []);

  const [showRemovePhotoModal, setShowRemovePhotoModal] = useState(false);
  const [profile, setProfile] = useState({
    name: user.name,
    email: user.email,
    role: user.role || "Software Developer"
  });
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);
  const [theme, setTheme] = useState(
    localStorage.getItem("srs-theme") || "light"
  );
  const [accentColor, setAccentColor] = useState("");
  const [accentNotice, setAccentNotice] = useState("");

  const changeAccentColor = (item) => {
    setAccentColor(item.color);
    setAccentNotice(`Custom accent colours (${item.name}) will be available soon!`);
  };

  const changeTheme = (nextTheme) => {
    setTheme(nextTheme);
    localStorage.setItem("srs-theme", nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
  };

  const connectGoogle = async () => {
    try {
      setGoogleConnecting(true);
      setGoogleError("");

      const result = await api("/api/google/connect");

      if (!result.authorizationUrl) {
        throw new Error("Google authorization URL was not received.");
      }

      sessionStorage.setItem("srs-google-connecting", "true");
      window.location.href = result.authorizationUrl;
    } catch (err) {
      setGoogleConnecting(false);
      setGoogleError(
        err.message || "Unable to connect your Google account. Please try again."
      );
    }
  };

  const disconnectGoogle = async () => {
    if (!window.confirm("Are you sure you want to disconnect your Google account?")) {
      return;
    }

    try {
      setNote("Disconnecting Google...");

      await api("/api/google/disconnect", {
        method: "POST"
      });

      setGoogleConnected(false);
      setGoogleEmail("");
      setGoogleJustConnected(false);
      setNote("Google account disconnected successfully.");
    } catch (err) {
      setNote(err.message || "Failed to disconnect Google.");
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();

    try {
      await api("/api/me/password", {
        method: "POST",
        body: JSON.stringify(password)
      });

      setPassword({
        currentPassword: "",
        newPassword: ""
      });

      setNote("Password changed successfully.");
    } catch (err) {
      setNote(err.message);
    }
  };

  const [profilePhoto, setProfilePhoto] = useState(
    user.profile_image || user.profilePhoto || ""
  );
  const [password, setPassword] = useState({ currentPassword: "", newPassword: "" });
  const [note, setNote] = useState("");
  const [googleConnecting, setGoogleConnecting] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const saveProfile = async (event) => {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setSaveProgress(0);
    setNote("");

    let progress = 0;

    const progressTimer = setInterval(() => {
      progress = Math.min(progress + 10, 90);
      setSaveProgress(progress);
    }, 150);

    try {
      const next = await api("/api/me", {
        method: "PATCH",
        body: JSON.stringify({
          ...profile,
          profile_image: profilePhoto
        })
      });

      clearInterval(progressTimer);
      setSaveProgress(100);

      const updated = {
        ...user,
        ...next,
        profilePhoto: next.profile_image || profilePhoto
      };

      const sessionUser = {
        ...updated,
        profile_image: "",
        profilePhoto: ""
      };

      sessionStorage.setItem("srs-session", JSON.stringify(sessionUser));
      setUser(updated);
      setNote("Profile saved successfully!");
    } catch (err) {
      clearInterval(progressTimer);
      setSaveProgress(0);
      setNote(err.message || "Failed to save profile.");
    } finally {
      clearInterval(progressTimer);
      setSaving(false);
    }
  };

  const remove = async () => {
    if (window.confirm("Delete your account and all projects permanently?")) {
      await api("/api/me", { method: "DELETE" });
      logout();
    }
  };

  const confirmRemovePhoto = () => {
    setProfilePhoto("");
    setShowRemovePhotoModal(false);
    setNote("Profile photo removed.");
  };

  return (
    <Layout user={{ ...user, ...profile }} page="settings" navigate={navigate} logout={logout}>
      <section className="content settings">
        <div className="welcome">
          <div>
            <small>ACCOUNT</small>
            <h1>Settings</h1>
            <p>Manage your profile and workspace access.</p>
          </div>
        </div>

       {note && <div className="message notice">{note}</div>}
<div className="settings-grid settings-grid-v2">

          {showRemovePhotoModal && (
            <div className="modal-backdrop">
              <div className="modal" role="dialog" aria-modal="true" aria-labelledby="remove-photo-title">
                <div className="section-head">
                  <h2 id="remove-photo-title">Remove profile photo?</h2>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setShowRemovePhotoModal(false)}
                    aria-label="Close"
                  >
                    ×
                  </button>
                </div>
                <p>Are you sure you want to remove your profile photo?</p>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setShowRemovePhotoModal(false)}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    className="delete-btn"
                    onClick={confirmRemovePhoto}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          )}

          <WorkspaceSettingsPanel />
  <section
  className="panel padded profile-settings-card"
  style={{ gridColumn: "1 / 2", gridRow: "1", width: "100%", maxWidth: "100%" }}
>
            <h2>Profile</h2>

            <div className="profile-photo-section">
              <div className="profile-photo" style={{ backgroundImage: profileGradient(user.id ?? user.email ?? profile.name) }}>
                {profilePhoto ? (
                  <img src={profilePhoto} alt="Profile" />
                ) : (
                  <span>{profile.name?.charAt(0).toUpperCase()}</span>
                )}
              </div>

              <div className="photo-actions">
                <label className="photo-btn">
                  <svg
                    className="photo-camera-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 7h3l1.5-2h7L17 7h3v11H4V7Z"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <circle
                      cx="12"
                      cy="12.5"
                      r="3"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                  </svg>
                  <span>Change photo</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    hidden
                    onChange={(event) => {
                      const file = event.target.files?.[0];

                      if (!file) return;

                      if (file.size > 2 * 1024 * 1024) {
                        setNote("Profile picture must be smaller than 2MB.");
                        return;
                      }

                      const reader = new FileReader();

                      reader.onload = () => {
                        setProfilePhoto(reader.result);
                      };

                      reader.readAsDataURL(file);
                    }}
                  />
                </label>

                <button
                  type="button"
                  className="remove-photo-btn"
                  onClick={() => setShowRemovePhotoModal(true)}
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="m19 6-1 14H6L5 6" />
                    <path d="M10 11v5M14 11v5" />
                  </svg>
                  Remove photo
                </button>

                <small>JPG or PNG · Max 2MB</small>
              </div>
            </div>

            <form onSubmit={saveProfile}>
              <label>
                Name
                <input
                  required
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                />
              </label>

              <label>
                Email
                <input
                  required
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                />
              </label>

              <label>
                Role / Designation
                <div className="select-wrapper">
                  <select
                    value={profile.role}
                    onChange={(e) => setProfile({ ...profile, role: e.target.value })}
                  >
                    <option value="Software Developer">Software Developer</option>
                    <option value="System Analyst">System Analyst</option>
                    <option value="Product Manager">Product Manager</option>
                    <option value="Project Lead">Project Lead</option>
                    <option value="Requirements Engineer">Requirements Engineer</option>
                    <option value="Student / Researcher">Student / Researcher</option>
                    <option value="Technical Architect">Technical Architect</option>
                  </select>
                </div>
                <small className="field-hint">Used for SRS cover pages and Prepared By authorship</small>
              </label>

              <button
                className="primary-btn full profile-save-btn"
                type="submit"
                disabled={saving}
              >
                {saving ? (
                  <div className="save-btn-progress">
                    <div className="save-btn-progress-header">
                      <span>Saving profile...</span>
                      <strong>{saveProgress}%</strong>
                    </div>

                    <div className="save-btn-progress-track">
                      <div
                        className="save-btn-progress-fill"
                        style={{ width: `${saveProgress}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  "Save profile"
                )}
              </button>
            </form>
          </section>
        
          <section
  className="panel padded account-security-v2"
  style={{ gridColumn: "2 / 3", gridRow: "2", width: "100%", maxWidth: "100%" }}
>
            <div className="account-security-head">
              <h3>Account security</h3>
              <p>Protect your workspace and keep your account up to date.</p>
            </div>

            <div className="account-security-list">
              <div className="security-row">
                <div className="security-row-main">
                  <span className="security-row-icon" aria-hidden="true">
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                  </span>
                  <div className="security-row-text">
                    <strong>Last signed in</strong>
                    <span>
                      {user.last_login_at
                        ? date(user.last_login_at)
                        : user.updated_at
                        ? date(user.updated_at)
                        : "Nov 25, 2026"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="security-row">
                <div className="security-row-main">
                  <span className="security-row-icon" aria-hidden="true">
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                  </span>
                  <div className="security-row-text">
                    <strong>Member since</strong>
                    <span>{user.created_at ? date(user.created_at) : "Nov 14, 2026"}</span>
                  </div>
                </div>
              </div>

              <div className="security-row">
                <div className="security-row-main">
                  <span className="security-row-icon" aria-hidden="true">
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <polyline points="9 12 11 14 15 10" />
                    </svg>
                  </span>
                  <div className="security-row-text">
                    <strong>Email verification</strong>
                    <span>Your account email is verified</span>
                  </div>
                </div>

                <span className="security-verified-pill">✓ Verified</span>
              </div>
            </div>
          </section>
          
  <section className="panel padded integration-card">
  <div className="integration-head">
    <h2 className="integration-title">Connected accounts</h2>
    <p className="integration-subtitle">
      Manage your third-party integrations and workspace accounts.
    </p>
  </div>

  <div className="integration-row">
    <div className="integration-provider-logo">
      <svg width="22" height="22" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.08H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.92l2.85-2.22c-.1-.28-.19-.61-.19-.6z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.08l3.66 2.84c.87-2.6 3.3-4.54 6.16-4.54z" />
      </svg>
    </div>

    <div className="integration-provider-content">
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
        <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: "#1e1933", whiteSpace: "nowrap" }}>
          Google
        </h3>

        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "3px 10px",
            borderRadius: "999px",
            fontSize: "11px",
            fontWeight: 600,
            lineHeight: 1.2,
            whiteSpace: "nowrap",
            width: "max-content",
            position: "static",
            flex: "0 0 auto",
            background: googleConnected ? "#ecfdf5" : "#fef2f2",
            color: googleConnected ? "#047857" : "#b91c1c",
            border: googleConnected ? "1px solid #a7f3d0" : "1px solid #fecaca",
          }}
        >
          <span
            style={{
              display: "inline-block",
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              background: googleConnected ? "#10b981" : "#ef4444",
              flexShrink: 0,
            }}
          />
          {googleConnected ? "Connected" : "Not connected"}
        </span>
      </div>

      <p className="integration-provider-desc">
        {googleConnected
          ? `Connected as ${googleEmail || user.email}`
          : "Connect your Google account to use Drive and Calendar."}
      </p>

      <div className="integration-tags">
        <span className="integration-tag">
          <svg width="13" height="13" viewBox="0 0 87.3 78" aria-hidden="true">
            <path fill="#0066da" d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8H0c0 1.55.4 3.1 1.2 4.5z" />
            <path fill="#00ac47" d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z" />
            <path fill="#ea4335" d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" />
            <path fill="#00832d" d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" />
            <path fill="#2684fc" d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" />
            <path fill="#ffba00" d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" />
          </svg>
          Google Drive
        </span>

        <span className="integration-tag">
          <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="3" fill="#fff" stroke="#4285F4" strokeWidth="2" />
            <path d="M3 9h18" stroke="#EA4335" strokeWidth="2" />
            <text x="12" y="18" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1967D2">31</text>
          </svg>
          Google Calendar
        </span>
      </div>
    </div>

    <div className="integration-action">
      {googleConnected ? (
        <button type="button" className="btn-disconnect" onClick={disconnectGoogle}>
          Disconnect
        </button>
      ) : (
        <button
          type="button"
          className="btn-connect-google"
          onClick={connectGoogle}
          disabled={googleConnecting}
        >
          <span>✦</span> {googleConnecting ? "Connecting..." : "Connect Google"}
        </button>
      )}
    </div>
  </div>

  {googleError && (
    <div className="google-connection-error">{googleError}</div>
  )}
</section>
        <section
            className="panel padded change-password-card"
            style={{ gridColumn: "1 / 2", gridRow: "3", width: "100%", maxWidth: "100%" }}
          >
            <h2> Change password</h2>

            <form onSubmit={changePassword}>
              <label>
                Current password
                <div className="password-input-wrapper">
                  <input
                    required
                    type={showCurrentPassword ? "text" : "password"}
                    value={password.currentPassword}
                    onChange={(e) =>
                      setPassword({ ...password, currentPassword: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    aria-label={showCurrentPassword ? "Hide password" : "Show password"}
                  >
                    {showCurrentPassword ? "🙈" : "👁️"}
                  </button>
                </div>
              </label>

              <label>
                New password
                <div className="password-input-wrapper">
                  <input
                    required
                    minLength="8"
                    type={showNewPassword ? "text" : "password"}
                    value={password.newPassword}
                    onChange={(e) =>
                      setPassword({ ...password, newPassword: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    aria-label={showNewPassword ? "Hide password" : "Show password"}
                  >
                    {showNewPassword ? "🙈" : "👁️"}
                  </button>
                </div>
              </label>

              <button className="primary-btn full">Update password</button>
            </form>
          </section>

          <section
            className="panel padded danger-zone-v1"
            style={{ gridColumn: "2 / 3", gridRow: "3", width: "100%", maxWidth: "100%" }}
          >
            <div className="danger-zone-head">
              <h2>
                Danger zone <span className="danger-zone-warn-icon" aria-hidden="true"></span>
              </h2>
              <p>Permanently delete your account, projects, and exports.</p>
            </div>

            <div className="danger-zone-rows">
              <div className="danger-zone-row">
                <div className="danger-zone-row-left">
                  <span className="danger-row-icon danger-row-icon--neutral" aria-hidden="true">
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                  </span>
                  <div className="danger-row-copy">
                    <strong>Logout</strong>
                    <span>Sign out from this device</span>
                  </div>
                </div>

                <button type="button" className="danger-logout-btn" onClick={logout}>
                  Logout
                </button>
              </div>

              <div className="danger-zone-row">
                <div className="danger-zone-row-left">
                  <span className="danger-row-icon danger-row-icon--alert" aria-hidden="true">
                    !
                  </span>
                  <div className="danger-row-copy">
                    <strong>Delete account</strong>
                    <span>Permanently delete your profile and all workspace data</span>
                  </div>
                </div>

                <button type="button" className="danger-delete-btn" onClick={remove}>
                  Delete account
                </button>
              </div>
            </div>
          </section>
        </div>
      </section>
    </Layout>
  );
}
function NotificationHistory({ user, navigate, logout }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await api("/api/notifications");
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      setError(err.message || "Unable to load notifications");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const markAsRead = async (id) => {
    try {
      await api(`/api/notifications/${id}/read`, { method: "PATCH" });
      window.dispatchEvent(new Event("notifications-updated"));
      await fetchNotifications();
    } catch (err) {
      setError(err.message || "Unable to mark notification as read");
    }
  };

  const markAllAsRead = async () => {
    try {
      await api("/api/notifications/read-all", { method: "PATCH" });
      window.dispatchEvent(new Event("notifications-updated"));
      await fetchNotifications();
    } catch (err) {
      setError(err.message || "Unable to mark all notifications as read");
    }
  };

  const deleteNotification = async (id) => {
    try {
      await api(`/api/notifications/${id}`, { method: "DELETE" });
      window.dispatchEvent(new Event("notifications-updated"));
      await fetchNotifications();
    } catch (err) {
      setError(err.message || "Unable to delete notification");
    }
  };

  const getTypeMeta = (type = "") => {
    const t = type.toLowerCase();
    if (t.includes("project")) return { label: "Project", cls: "project" };
    if (t.includes("drive") || t.includes("google") || t.includes("sync")) return { label: "Integration", cls: "integration" };
    if (t.includes("ai") || t.includes("srs") || t.includes("generate")) return { label: "AI Generator", cls: "ai" };
    if (t.includes("security") || t.includes("email") || t.includes("password")) return { label: "Security", cls: "security" };
    return { label: "Update", cls: "default" };
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  };
const renderIcon = (cls) => {
  if (cls === "project") return <span>🚀</span>;
  if (cls === "integration") return <span>☁️</span>;
  if (cls === "ai") return <span>✨</span>;
  if (cls === "security") return <span>🛡️</span>;
  return <span>🔔</span>;
};
  const getActionLabel = (cls) => {
    if (cls === "ai") return "Review document";
    if (cls === "integration") return "View file";
    return "View details";
  };

  const filteredNotifications = notifications.filter((n) => {
    const t = (n.type || "").toLowerCase();
    if (filter === "unread" && n.is_read) return false;
    if (filter === "projects" && !t.includes("project")) return false;
    if (filter === "system" && t.includes("project")) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const text = `${n.title || ""} ${n.message || ""} ${n.type || ""}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });

  return (
    <Layout user={user} page="notifications" navigate={navigate} logout={logout}>
      <section className="content notifications-page">
        <div className="welcome">
          <div>
<<<<<<< HEAD
            <small className="notif-eyebrow">YOUR WORKSPACE</small>
=======
            <button
              type="button"
              className="notification-back-btn"
              onClick={() => navigate("dashboard")}
            >
              ← Back to Dashboard
            </button>
            <small>YOUR WORKSPACE</small>
>>>>>>> 5ce2e63da3fc12b20f29086f620c9cebfaaf218c
            <h1>Notification History</h1>
            <p>Review recent activity, alerts, and updates across your workspace.</p>
          </div>
        </div>

        <div className="notif-toolbar">
          <div className="notif-tabs" role="tablist" aria-label="Filter notifications">
            <button
              type="button"
              className={`notif-tab ${filter === "all" ? "active" : ""}`}
              onClick={() => setFilter("all")}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              className={`notif-tab ${filter === "unread" ? "active" : ""}`}
              onClick={() => setFilter("unread")}
            >
              <span className="notif-unread-dot" aria-hidden="true" />
              Unread ({unreadCount})
            </button>
            <button
              type="button"
              className={`notif-tab ${filter === "projects" ? "active" : ""}`}
              onClick={() => setFilter("projects")}
            >
              Projects
            </button>
            <button
              type="button"
              className={`notif-tab ${filter === "system" ? "active" : ""}`}
              onClick={() => setFilter("system")}
            >
              System
            </button>
          </div>

          <div className="notif-toolbar-actions">
            {unreadCount > 0 && (
              <button
                type="button"
                className="notification-mark-all-btn"
                onClick={markAllAsRead}
              >
                ✓ Mark all as read
              </button>
            )}
            <button
              type="button"
              className="notif-settings-btn"
              onClick={() => navigate("settings")}
            >
              ⚙ Settings
            </button>
          </div>
        </div>

        <section className="panel notif-card">
          <div className="notif-card-header">
            <div className="notif-card-title">
              <h2>All notifications</h2>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "4px 12px",
                  marginLeft: "8px",
                  borderRadius: "999px",
                  backgroundColor: "#f3effb",
                  border: "1px solid #dfd4f5",
                  color: "#6339b3",
                  fontSize: "12px",
                  fontWeight: 700,
                  lineHeight: 1.2,
                  whiteSpace: "nowrap",
                  width: "auto",
                  height: "auto",
                  flexShrink: 0,
                }}
              >
                {unreadCount} unread
              </div>
            </div>

            <div className="notif-search-box">
              <span className="notif-search-icon" aria-hidden="true">🔍</span>
              <input
                type="text"
                placeholder="Search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="empty">
              <b>Loading notifications...</b>
            </div>
          ) : error ? (
            <div className="empty">
              <b>{error}</b>
              <button className="btn-secondary" onClick={fetchNotifications}>
                Try again
              </button>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="empty">
              <b>No notifications found</b>
              <span>
                {search.trim()
                  ? "Try a different search term."
                  : filter === "unread"
                  ? "You're all caught up!"
                  : "No notifications yet."}
              </span>
            </div>
          ) : (
            <div className="notification-list">
              {filteredNotifications.map((notification) => {
                const meta = getTypeMeta(notification.type);
                return (
                  <div
                    className={`notification-item ${notification.is_read ? "" : "unread"}`}
                    key={notification.id}
                  >
                    <div className={`notif-icon-badge type-${meta.cls}`}>
                      {renderIcon(meta.cls)}
                      {!notification.is_read && <span className="notif-badge-dot" />}
                    </div>

                    <div className="notification-content">
                      <div className="notif-item-top">
                        <b>{notification.title}</b>
                        <span className={`notif-category-pill pill-${meta.cls}`}>
                          {meta.label}
                        </span>
                      </div>
                      <p>{notification.message}</p>
                      <small>{formatDate(notification.created_at)}</small>
                    </div>

                    <div className="notification-actions">
                      {!notification.is_read ? (
                        <button
                          type="button"
                          className="notif-action-btn primary-soft"
                          onClick={() => markAsRead(notification.id)}
                        >
                          Mark as read
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="notif-action-btn"
                          onClick={() => navigate("projects")}
                        >
                          {getActionLabel(meta.cls)}
                        </button>
                      )}

                      <button
                        type="button"
                        className="notif-delete-icon-btn"
                      onClick={() => setDeleteTarget(notification)}
                        aria-label="Delete notification"
                        title="Delete"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 6h18"/>
                          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
                          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </section>
      
    </Layout>
  );
}
function HelpSupport({ user, navigate, logout }) {
    const [ticketForm, setTicketForm] = useState({
    subject: "",
    category: "",
    priority: "Medium",
    description: ""
  });

  const [submitting, setSubmitting] = useState(false);
  const [tickets, setTickets] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [ticketDetails, setTicketDetails] = useState(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [loadingTicketDetails, setLoadingTicketDetails] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [ticketFilter, setTicketFilter] = useState("All");
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [supportMessage, setSupportMessage] = useState("");
  const loadTickets = async () => {
  try {
    setLoadingTickets(true);
    const data = await api("/api/support/tickets");
    setTickets(data.tickets || []);
  } catch (error) {
    setSupportMessage(error.message);
  } finally {
    setLoadingTickets(false);
  }
};
const filteredTickets = tickets.filter((ticket) => {
  if (ticketFilter === "All") return true;

  if (ticketFilter === "Open") {
    return ticket.status === "Pending " || ticket.status === "Open";
  }

  return ticket.status === ticketFilter;
});
const sendTicketReply = async (event) => {
  event.preventDefault();

  if (!replyMessage.trim() || !selectedTicket) return;

  try {
    setSendingReply(true);

    await api(`/api/support/tickets/${selectedTicket}/replies`, {
      method: "POST",
      body: JSON.stringify({ message: replyMessage })
    });

    setReplyMessage("");
    await openTicket(selectedTicket);
  } catch (error) {
    setSupportMessage(error.message);
  } finally {
    setSendingReply(false);
  }
};
 const sendAdminReply = async (event) => {
  event.preventDefault();

  if (!replyMessage.trim() || !selectedTicket) return;

  try {
    setSendingReply(true);

    await api(`/api/admin/support/tickets/${selectedTicket.id}/replies`, {
      method: "POST",
      body: JSON.stringify({ message: replyMessage })
    });

    setReplyMessage("");
    await openAdminTicket(selectedTicket.id);
  } catch (error) {
    setMessage(error.message);
  } finally {
    setSendingReply(false);
  }
};
const openTicket = async (ticketId) => {
  try {
    setLoadingTicketDetails(true);
    setSelectedTicket(ticketId);

    const data = await api(`/api/support/tickets/${ticketId}`);

    setTicketDetails(data.ticket);
  } catch (error) {
    setSupportMessage(error.message);
  } finally {
    setLoadingTicketDetails(false);
  }
};
  const submitTicket = async (event) => {
    event.preventDefault();

    setSubmitting(true);
    setSupportMessage("");

    try {
      await api("/api/support/tickets", {
        method: "POST",
        body: JSON.stringify(ticketForm)
      });

      setTicketForm({
        subject: "",
        category: "",
        priority: "Medium",
        description: ""
      });

      setSupportMessage("Your support ticket was submitted successfully!");
    } catch (error) {
      setSupportMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  };
  useEffect(() => {
  loadTickets();
}, []);
const [ticketSearch, setTicketSearch] = useState("");

const getTicketCount = (status) => {
  if (status === "All") return tickets.length;
  return tickets.filter(
    (t) => (t.status || "").toLowerCase() === status.toLowerCase()
  ).length;
};

const displayedTickets = filteredTickets.filter((t) => {
  const q = ticketSearch.trim().toLowerCase();
  if (!q) return true;
  return (
    (t.subject || "").toLowerCase().includes(q) ||
    (t.category || "").toLowerCase().includes(q) ||
    (t.status || "").toLowerCase().includes(q)
  );
});

const focusTicketForm = () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
  const firstInput = document.querySelector(".content input, .content textarea");
  if (firstInput) firstInput.focus();
};
  return (
   <Layout user={user} page="help" navigate={navigate} logout={logout}>
      <section className="content">
        <div className="welcome">
          <div>
            <small>SUPPORT CENTRE</small>
            <h1>How can we help you?</h1>
            <p>Find quick answers, documentation, and direct assistance for your workspace.</p>
          </div>
        </div>

  <section className="panel padded support-form-card srs-ticket-card">
  <div className="srs-ticket-head">
    <div className="srs-ticket-head-left">
      <div className="srs-ticket-icon-badge" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
          <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
        </svg>
      </div>
      <div>
        <h2>Raise a Support Ticket</h2>
        <p>Tell us about your issue or question. We usually respond within 2 hours.</p>
      </div>
    </div>
    <span className="srs-ticket-req-note">* Required fields</span>
  </div>

  <form onSubmit={submitTicket} className="support-form srs-ticket-form">
    <label className="srs-field">
      <span className="srs-field-label">Subject *</span>
      <div className="srs-input-wrap">
        <svg className="srs-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
          <path d="M13 5v2M13 17v2M13 11v2" />
        </svg>
        <input
          type="text"
          placeholder="e.g., Unable to generate SRS document from workspace"
          required
          minLength={3}
          maxLength={255}
          value={ticketForm.subject}
          onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
        />
      </div>
    </label>

    <div className="support-form-row">
      <label className="srs-field">
        <span className="srs-field-label">Category *</span>
        <div className="srs-input-wrap">
          <svg className="srs-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z" />
            <path d="M7 7h.01" />
          </svg>
          <select
            required
            value={ticketForm.category}
            onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
          >
            <option value="">Select category</option>
            <option value="Technical Support">Technical Support</option>
            <option value="Account">Account</option>
            <option value="Projects">Projects</option>
            <option value="SRS Documents">SRS Documents</option>
            <option value="Templates">Templates</option>
            <option value="General">General</option>
          </select>
        </div>
      </label>

      <label className="srs-field">
        <span className="srs-field-label">Priority *</span>
        <div className="srs-input-wrap">
          <svg className="srs-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
            <line x1="4" y1="22" x2="4" y2="15" />
          </svg>
          <select
            value={ticketForm.priority}
            onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}
          >
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Urgent">Urgent</option>
          </select>
        </div>
      </label>
    </div>

    <label className="srs-field">
      <span className="srs-field-label">Description *</span>
      <textarea
        placeholder="Describe your issue or request in detail. What happened, and what did you expect to happen?"
        required
        minLength={10}
        maxLength={5000}
        rows={4}
        value={ticketForm.description}
        onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
      />
    </label>

    {supportMessage && (
      <div className="message notice">{supportMessage}</div>
    )}

    <div className="srs-ticket-actions">
      <button
        type="submit"
        className="primary-btn srs-ticket-submit"
        disabled={submitting}
      >
        {submitting ? "Submitting..." : "Submit Ticket →"}
      </button>

      <button
        type="button"
        className="srs-ticket-cancel"
        onClick={() =>
          setTicketForm({
            subject: "",
            category: "",
            priority: "Medium",
            description: ""
          })
        }
      >
        Cancel
      </button>
    </div>
  </form>
</section>
{/* Your Tickets Section */}
<section className="panel padded support-tickets-card yt-card">
  <div className="yt-header">
    <div>
      <h2>Your Tickets</h2>
      <p>Track your support requests and responses.</p>
    </div>

    <div className="yt-search-wrap">
      <span className="yt-search-icon" aria-hidden="true">🔍</span>
      <input
        type="text"
        placeholder="Search tickets..."
        value={ticketSearch}
        onChange={(e) => setTicketSearch(e.target.value)}
      />
    </div>
  </div>

  <div className="yt-filters" role="tablist" aria-label="Ticket status filters">
    {["All", "Open", "In Progress", "Resolved", "Closed"].map((filter) => {
      const isActive = ticketFilter === filter;
      const count = getTicketCount(filter);
      return (
        <button
          key={filter}
          type="button"
          role="tab"
          aria-selected={isActive}
          className={`yt-filter-pill ${isActive ? "active" : ""}`}
          onClick={() => setTicketFilter(filter)}
        >
          <span>{filter}</span>
          <span className="yt-filter-count">{count}</span>
        </button>
      );
    })}
  </div>

 {selectedTicket && (
  <div className="td-shell support-td-wrap">
    <div className="td-topbar">
      <button
        type="button"
        className="td-back-btn"
        onClick={() => {
          setSelectedTicket(null);
          setTicketDetails(null);
        }}
      >
        ← Back to Tickets
      </button>

      {loadingTicketDetails ? (
        <p className="td-muted">Loading conversation...</p>
      ) : ticketDetails ? (
        <div className="td-title-row">
          <div>
            <h2>{ticketDetails.subject}</h2>
            <p className="td-subtitle">
              <span>{ticketDetails.category || "General Support"}</span>
              <span>•</span>
              <span>{ticketDetails.priority || "Medium"} Priority</span>
            </p>
          </div>

          <span
            className={`td-status-pill status-${(
              ticketDetails.status || "pending"
            )
              .toLowerCase()
              .replace(/\s+/g, "-")}`}
          >
            {ticketDetails.status}
          </span>
        </div>
      ) : null}
    </div>

    {!loadingTicketDetails && ticketDetails && (
      <div className="td-grid">
        {/* Left: Conversation Thread + Inline Reply */}
        <div className="td-main">
          <div className="td-thread">
            <div className="td-msg td-msg-user">
              <div className="td-msg-head">
                <div className="td-avatar td-avatar-user">
                  {(user?.name || "You")
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div>
                  <strong>You</strong>
                  <small>
                    Original Request
                    {ticketDetails.created_at
                      ? ` • ${new Date(ticketDetails.created_at).toLocaleString()}`
                      : ""}
                  </small>
                </div>
              </div>
              <p>{ticketDetails.description}</p>
            </div>

            {(ticketDetails.replies || []).map((reply) => {
              const isAdmin = reply.sender_type === "admin";
              return (
                <div
                  className={`td-msg ${isAdmin ? "td-msg-admin" : "td-msg-user"}`}
                  key={reply.id}
                >
                  <div className="td-msg-head">
                    <div
                      className={`td-avatar ${
                        isAdmin ? "td-avatar-admin" : "td-avatar-user"
                      }`}
                    >
                      {isAdmin
                        ? "🎧"
                        : (user?.name || "You")
                            .split(" ")
                            .map((w) => w[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                    </div>
                    <div>
                      <strong>{isAdmin ? "Support Team" : "You"}</strong>
                      <small>
                        {isAdmin ? "Support Agent" : "Your Reply"}
                        {reply.created_at
                          ? ` • ${new Date(reply.created_at).toLocaleString()}`
                          : ""}
                      </small>
                    </div>
                  </div>
                  <p>{reply.message}</p>
                </div>
              );
            })}
          </div>

          <form onSubmit={sendTicketReply} className="td-reply-box">
            <input
              type="text"
              placeholder="Write your reply..."
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              required
            />
            <button
              type="submit"
              className="td-send-btn"
              disabled={sendingReply}
            >
              {sendingReply ? "Sending..." : "Send Reply"}
            </button>
          </form>
        </div>

        {/* Right: Ticket Details Sidebar */}
        <aside className="td-sidebar">
          <h3>Ticket Details</h3>

          <div className="td-detail-row">
            <span>Status</span>
            <span
              className={`td-status-pill status-${(
                ticketDetails.status || "pending"
              )
                .toLowerCase()
                .replace(/\s+/g, "-")}`}
            >
              {ticketDetails.status}
            </span>
          </div>

          <div className="td-detail-row">
            <span>Priority</span>
            <span
              className={`td-priority-pill priority-${(
                ticketDetails.priority || "medium"
              ).toLowerCase()}`}
            >
              {ticketDetails.priority} Priority
            </span>
          </div>

          <div className="td-detail-row">
            <span>Category</span>
            <strong>{ticketDetails.category || "General Support"}</strong>
          </div>

          <div className="td-detail-row">
            <span>Ticket ID</span>
            <strong>#{ticketDetails.id}</strong>
          </div>

          <div className="td-detail-row">
            <span>Created</span>
            <strong>
              {ticketDetails.created_at
                ? new Date(ticketDetails.created_at).toLocaleDateString()
                : "Recent"}
            </strong>
          </div>

          <div className="td-divider" />

          <small style={{ color: "#64748b", fontSize: "12px" }}>
            Need urgent help? Our team typically responds within a few hours.
          </small>
        </aside>
      </div>
    )}
  </div>
)}
  <div className="support-ticket-list">
    {loadingTickets ? (
      <p className="yt-loading">Loading your tickets...</p>
    ) : tickets.length === 0 ? (
      <div className="yt-empty">
        <div className="yt-empty-icon" aria-hidden="true">🎫</div>
        <h3>No support tickets yet</h3>
        <p>
          When you submit a request using the form above, you can track its
          status and responses right here.
        </p>
        <button
          type="button"
          className="yt-empty-btn"
          onClick={focusTicketForm}
        >
          Create your first ticket
        </button>
      </div>
    ) : displayedTickets.length === 0 ? (
      <div className="yt-empty">
        <div className="yt-empty-icon" aria-hidden="true">🔍</div>
        <h3>No matching tickets</h3>
        <p>Try clearing your search or switching to another status filter.</p>
      </div>
    ) : (
      displayedTickets.map((ticket) => (
        <div
          className="support-ticket-item"
          key={ticket.id}
          onClick={() => openTicket(ticket.id)}
          style={{ cursor: "pointer" }}
        >
          <div>
            <h3>{ticket.subject}</h3>
            <p>{ticket.category}</p>
          </div>
          <div className="support-ticket-badges">
            <span
              className={`ticket-status status-${ticket.status
                .toLowerCase()
                .replace(/\s+/g, "-")}`}
            >
              {ticket.status}
            </span>
            <span
              className={`ticket-priority priority-${ticket.priority.toLowerCase()}`}
            >
              {ticket.priority} Priority
            </span>
          </div>
        </div>
      ))
    )}
  </div>
</section>
    </section>
    </Layout>
  );
}
<<<<<<< HEAD
=======
function Practice({ user, navigate, logout }) {
  return (
    <Layout user={user} page="practice" navigate={navigate} logout={logout}>
      <section className="content" />
    </Layout>
  );
}
>>>>>>> 5ce2e63da3fc12b20f29086f620c9cebfaaf218c
function Announcements({ user, navigate, logout }) {
  const announcements = [
    {
      id: 4,
      title: "SRS Generation Limit Update (3 per Account)",
      description: "Each account can now generate up to 3 SRS documents. You can track your remaining generations directly under the Generate SRS button, and view, edit, or export your existing documents anytime.",
      priority: "Important",
      date: "December 16, 2026",
      category: "Announcements",
      tags: ["Limits", "Generations", "Workspace"],
      readTime: "2 min read",
      isNew: true,
      helpfulCount: 24
    },
    {
      id: 1,
      title: "Welcome to SRS AI!",
      description: "Welcome to SRS AI. Create projects, clarify requirements and generate professional Software Requirements Specification documents.",
      priority: "Important",
      date: "November 24, 2026",
      category: "Product Releases",
      tags: ["Launch", "Workspace"],
      readTime: "2 min read",
      helpfulCount: 42
    },
    {
      id: 2,
      title: "Google Integration Available",
      description: "You can connect your Google account to export SRS documents to Google Drive and manage project deadlines through Google Calendar.",
      priority: "Normal",
      date: "November 24, 2026",
      category: "Product Releases",
      tags: ["Google Drive", "Calendar", "Export"],
      readTime: "3 min read",
      helpfulCount: 18
    },
    {
      id: 3,
      title: "Stay Updated",
      description: "Check this page regularly for new features, improvements and important SRS AI updates.",
      priority: "Normal",
      date: "November 24, 2026",
      category: "System",
      tags: ["Updates", "News"],
      readTime: "1 min read",
      helpfulCount: 11
    }
  ];

  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("All Updates");
  const [helpfulMap, setHelpfulMap] = useState({});
  const [subscribed, setSubscribed] = useState(false);

  const categories = ["All Updates", "Product Releases", "Announcements", "Improvements", "System"];

  const getCount = (cat) =>
    cat === "All Updates"
      ? announcements.length
      : announcements.filter((a) => a.category === cat).length;

  const filtered = announcements.filter((item) => {
    const matchesCat = activeFilter === "All Updates" || item.category === activeFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.tags.some((t) => t.toLowerCase().includes(q));
    return matchesCat && matchesQuery;
  });

  const toggleHelpful = (id) => {
    setHelpfulMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <Layout user={user} page="announcements" navigate={navigate} logout={logout}>
      <section className="content ann-page">
        <div className="ann-header">
          <div className="ann-header-left">
            <span className="ann-eyebrow">✦ What's new</span>
            <h1>What's happening at SRS AI?</h1>
            <p>Stay updated with the latest product releases, improvements, and workspace news.</p>
          </div>

          <div className="ann-header-actions">
            <div className="ann-search-wrap">
              <span className="ann-search-icon" aria-hidden="true">🔍</span>
              <input
                type="text"
                placeholder="Search updates..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="ann-subscribe-btn"
              onClick={() => setSubscribed((s) => !s)}
            >
              <span>🔔</span>
              <span>{subscribed ? "Subscribed" : "Subscribe to updates"}</span>
            </button>
          </div>
        </div>

        <div className="ann-filters" role="tablist" aria-label="Announcement categories">
          {categories.map((cat) => {
            const isActive = activeFilter === cat;
            const count = getCount(cat);
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`ann-filter-pill ${isActive ? "active" : ""}`}
                onClick={() => setActiveFilter(cat)}
              >
                <span>{cat}</span>
                {count > 0 && <span className="ann-filter-count">{count}</span>}
              </button>
            );
          })}
        </div>

        <div className="ann-list">
          {filtered.length === 0 ? (
            <div className="ann-empty">No announcements match your search.</div>
          ) : (
            filtered.map((item) => {
              const isHelpful = !!helpfulMap[item.id];
              const totalHelpful = item.helpfulCount + (isHelpful ? 1 : 0);
              const priorityClass = (item.priority || "update").toLowerCase();

              return (
                <article className="ann-card" key={item.id}>
                  <div className="ann-card-top">
                    <div className="ann-badges">
                      <span className={`ann-badge ${priorityClass}`}>
                        {priorityClass === "important" ? "⚠ " : "🚀 "}
                        {item.priority}
                      </span>
                      {item.isNew && <span className="ann-badge-new">New</span>}
                    </div>
                    <div className="ann-meta">
                      <span>{item.date}</span>
                      <span>•</span>
                      <span>◷ {item.readTime}</span>
                    </div>
                  </div>

                  <h3>{item.title}</h3>
                  <p>{item.description}</p>

                  <div className="ann-card-footer">
                    <div className="ann-tags">
                      {item.tags.map((tag) => (
                        <span className="ann-tag" key={tag}>#{tag}</span>
                      ))}
                    </div>

                    <div className="ann-footer-actions">
                      <button type="button" className="ann-read-link">
                        Read full update →
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>
    </Layout>
  );
}

function AboutSRS({ user, navigate, logout }) {
  const features = [
    {
      title: "Create Projects",
      desc: "Start and manage your software projects in one collaborative workspace.",
      icon: "🚀",
    },
    {
      title: "AI-Guided Requirements",
      desc: "Get smart suggestions and clarify requirements through guided discovery.",
      icon: "🤖",
    },
    {
      title: "Generate SRS Documents",
      desc: "Generate professional Software Requirements Specification documents.",
      icon: "📄",
    },
    {
      title: "Export Documents",
      desc: "Download documents instantly in polished PDF and DOCX formats.",
      icon: "📥",
    },
    {
      title: "Google Drive Integration",
      desc: "Export and sync SRS documents directly to Google Drive.",
      icon: "📁",
    },
    {
      title: "Google Calendar Integration",
      desc: "Manage project deadlines through synced calendar events.",
      icon: "📅",
    },
    {
      title: "Project Management",
      desc: "Track project details, versions, technologies, and status.",
      icon: "📊",
    },
    {
      title: "Support Centre",
      desc: "Get instant guidance and developer support whenever you need it.",
      icon: "🎧",
    },
  ];

return (
    <Layout user={user} page="about" navigate={navigate} logout={logout}>
      <section className="content about-content">
        {/* Top Purple Hero Banner */}
      <div
  className="about-hero-card"
  style={{ minHeight: "340px", padding: "64px 56px", alignItems: "center" }}
>
          <div className="about-hero-text">
            <span className="about-hero-pill">✦ GET TO KNOW US</span>
            <h1>
              About SRS AI <span className="hero-sparkle">✦</span>
            </h1>
            <h3>Your Smart Software Requirements Assistant</h3>
            <p>
              SRS AI is an AI-powered platform designed to simplify and improve the
              software requirements planning process.
            </p>
            <div className="about-hero-tags">
              <span className="about-hero-tag">⚡ AI-Powered</span>
              <span className="about-hero-tag">📄 SRS Generator</span>
            </div>
          </div>

          <div className="about-hero-icon-circle" aria-hidden="true">
            🤖
          </div>
        </div>

        {/* Our Purpose & Why SRS AI */}
        <div className="about-intro-grid">
          <article className="about-intro-card">
            <span className="about-intro-icon target-tint">🎯</span>
            <h2>Our Purpose</h2>
            <p>
              To make software requirements planning easier, more organized and
              more efficient for students, developers and project teams.
            </p>
          </article>

          <article className="about-intro-card">
            <span className="about-intro-icon star-tint">⭐</span>
            <h2>Why SRS AI?</h2>
            <p>
              Creating clear and professional SRS documents can be time-consuming.
              SRS AI helps users collect, clarify and document requirements with
              AI assistance.
            </p>
          </article>
        </div>

        {/* Key Features Section */}
        <div className="about-panel features-panel">
          <div className="about-header">
            <div className="title-row">
              <h2>
                Key Features <span className="title-sparkle">✦</span>
              </h2>
            </div>
            <p className="subtitle">
              Everything you need to take a software idea from initial concept to a production-ready SRS.
            </p>
          </div>

          <div className="features-grid">
            {features.map((feat) => (
              <article key={feat.title} className="feature-card">
                <span className="feature-icon-box">{feat.icon}</span>
                <div className="feature-info">
                  <h3>{feat.title}</h3>
                  <p>{feat.desc}</p>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Lower Cards Section */}
        <div className="about-bottom-grid">
          <article className="bottom-card">
            <span className="about-pill people-badge">👥 People & Teams</span>
            <h2>Who Can Use SRS AI?</h2>
            <p>
              Students, developers, project teams, and anyone planning a software application.
            </p>
          </article>

          <article className="bottom-card">
            <span className="about-pill goal-badge">🏆 Vision</span>
            <h2>Our Goal</h2>
            <p>
              Make software requirements planning easier, smarter, and more efficient.
            </p>
          </article>
<article className="bottom-card branding-card">
            <h2>SRS AI</h2>
            <p className="branding-tagline">Build Better. Plan Smarter.</p>
            <span className="version-pill">Version 1.0.0</span>
          </article>
        </div>
      </section>
    </Layout>
  );
}
function AdminSupport({ user, navigate, logout }) {
  const [tickets, setTickets] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);
  const [selectedAdminUser, setSelectedAdminUser] = useState(null);
  const [adminUserDetailsLoading, setAdminUserDetailsLoading] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [usersLoading, setUsersLoading] = useState(false);
  const [adminProjects, setAdminProjects] = useState([]);
  const [projectSearch, setProjectSearch] = useState("");
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [selectedAdminProject, setSelectedAdminProject] = useState(null);
  const [adminProjectDetailsLoading, setAdminProjectDetailsLoading] = useState(false);
  const [adminDocuments, setAdminDocuments] = useState([]);
  const [documentSearch, setDocumentSearch] = useState("");
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [selectedAdminDocument, setSelectedAdminDocument] = useState(null);
  const [adminDocumentDetailsLoading, setAdminDocumentDetailsLoading] = useState(false);
  const [stats, setStats] = useState({
  totalUsers: 0,
  totalProjects: 0,
  totalDocuments: 0,
  totalTickets: 0,
  openTickets: 0
});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [replyMessage, setReplyMessage] = useState("");
const [sendingReply, setSendingReply] = useState(false);
const loadAdminProjects = async () => {
  try {
    setProjectsLoading(true);

    const data = await api("/api/admin/projects");
    setAdminProjects(data.projects || []);
  } catch (error) {
    setMessage(error.message);
  } finally {
    setProjectsLoading(false);
  }
};
const loadAdminDocuments = async () => {
  try {
    setDocumentsLoading(true);

    const data = await api("/api/admin/documents");
    setAdminDocuments(data.documents || []);
  } catch (error) {
    setMessage(error.message);
  } finally {
    setDocumentsLoading(false);
  }
};
const openAdminDocument = async (documentId) => {
  try {
    setAdminDocumentDetailsLoading(true);

    const data = await api(`/api/admin/documents/${documentId}`);

    setSelectedAdminDocument(data.document);
  } catch (error) {
    setMessage(error.message);
  } finally {
    setAdminDocumentDetailsLoading(false);
  }
};
const openAdminProject = async (projectId) => {
  try {
    setAdminProjectDetailsLoading(true);

    const data = await api(`/api/admin/projects/${projectId}`);
    setSelectedAdminProject(data.project);
  } catch (error) {
    setMessage(error.message);
  } finally {
    setAdminProjectDetailsLoading(false);
  }
};
const loadAdminUsers = async () => {
  try {
    setUsersLoading(true);

    const data = await api("/api/admin/users");
    setAdminUsers(data.users || []);
  } catch (error) {
    setMessage(error.message);
  } finally {
    setUsersLoading(false);
  }
};
const openAdminUser = async (userId) => {
  try {
    setAdminUserDetailsLoading(true);

    const data = await api(`/api/admin/users/${userId}`);
    setSelectedAdminUser(data.user);
  } catch (error) {
    setMessage(error.message);
  } finally {
    setAdminUserDetailsLoading(false);
  }
};
const updateAdminUserStatus = async () => {
  if (!selectedAdminUser) return;

  const newStatus = !selectedAdminUser.is_active;

  try {
    const data = await api(
      `/api/admin/users/${selectedAdminUser.id}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ is_active: newStatus })
      }
    );

    setSelectedAdminUser((previous) => ({
      ...previous,
      is_active: data.user.is_active
    }));

    await loadAdminUsers();
    setMessage("Account status updated successfully.");
  } catch (error) {
    setMessage(error.message);
  }
};
const loadAdminStats = async () => {
  try {
    const data = await api("/api/admin/dashboard/stats");
    setStats(data);
  } catch (error) {
    setMessage(error.message);
  }
};

const loadAdminTickets = async () => {
    try {
      setLoading(true);
      const data = await api("/api/admin/support/tickets");
      setTickets(data.tickets || []);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };
const openAdminTicket = async (ticketId) => {
  try {
    setLoading(true);
    const data = await api(`/api/admin/support/tickets/${ticketId}`);
    console.log("ADMIN TICKET DETAILS:", data.ticket);
    setSelectedTicket(data.ticket);
  } catch (error) {
    setMessage(error.message);
  } finally {
    setLoading(false);
  }
};
const sendAdminReply = async (event) => {
  event.preventDefault();

  if (!replyMessage.trim() || !selectedTicket) return;

  try {
    setSendingReply(true);

    await api(`/api/admin/support/tickets/${selectedTicket.id}/replies`, {
      method: "POST",
      body: JSON.stringify({ message: replyMessage })
    });

    setReplyMessage("");

    await openAdminTicket(selectedTicket.id);
  } catch (error) {
    setMessage(error.message);
  } finally {
    setSendingReply(false);
  }
};
const updateAdminTicketStatus = async (status) => {
  try {
    await api(`/api/admin/support/tickets/${selectedTicket.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });

    await openAdminTicket(selectedTicket.id);
    await loadAdminTickets();
  } catch (error) {
    setMessage(error.message);
  }
};

const updateAdminTicketPriority = async (priority) => {
  try {
    await api(`/api/admin/support/tickets/${selectedTicket.id}`, {
      method: "PATCH",
      body: JSON.stringify({ priority })
    });

    await openAdminTicket(selectedTicket.id);
    await loadAdminTickets();
  } catch (error) {
    setMessage(error.message);
  }
};useEffect(() => {
  loadAdminTickets();
  loadAdminStats();
  loadAdminUsers();
  loadAdminProjects();
  loadAdminDocuments();
}, []);

  return (
   <Layout user={user} page="admin-support" navigate={navigate} logout={logout}>
   <section className="content admin-support">
          <div className="welcome">
          <div>
            <small>ADMIN PANEL</small>
            <h1>Support Dashboard</h1>
            <p>Manage user requests, workspace permissions, and system operations.</p>
          </div>
        </div>
<div className="admin-stats-grid">
  <div className="admin-stat-card">
    <span>Total Users</span>
    <h2>{stats.totalUsers}</h2>
  </div>
    <div className="admin-stat-card">
    <span>Total Projects</span>
    <h2>{stats.totalProjects}</h2>
  </div>

  <div className="admin-stat-card">
    <span>Total Documents</span>
    <h2>{stats.totalDocuments}</h2>
  </div>

  <div className="admin-stat-card">
    <span>Total Tickets</span>
    <h2>{stats.totalTickets}</h2>
  </div>

  <div className="admin-stat-card">
    <span>Open Tickets</span>
    <h2>{stats.openTickets}</h2>
  </div>
</div>
<section className="panel padded admin-users-panel">
  <div className="section-head">
    <div>
      <h2>User Management</h2>
      <p>View and search registered users.</p>
    </div>
  </div>

  <input
    type="text"
    placeholder="Search by name or email..."
    value={userSearch}
    onChange={(e) => setUserSearch(e.target.value)}
  />
{adminUserDetailsLoading && <p>Loading user details...</p>}

{selectedAdminUser && (
  <div className="admin-user-details">
    <button
  type="button"
  className="admin-back-btn"
  onClick={() => setSelectedAdminUser(null)}
>
  ← Back to Users
</button>

    <h2>{selectedAdminUser.name}</h2>
  <p>Email: {selectedAdminUser.email}</p>

<p>
  Account Status: 
  <strong>
    {selectedAdminUser.is_active ? " Active" : " Deactivated"}
  </strong>
</p>

<div style={{ marginBottom: "16px" }}>
  <button
    type="button"
    onClick={updateAdminUserStatus}
  >
    {selectedAdminUser.is_active
      ? "Deactivate Account"
      : "Activate Account"}
  </button>
</div>
 <p>
  Joined: {selectedAdminUser.created_at
    ? new Date(selectedAdminUser.created_at).toLocaleDateString()
    : "N/A"}
</p>
    <p>
      Last Login: {selectedAdminUser.last_login_at
        ? new Date(selectedAdminUser.last_login_at).toLocaleString()
        : "Never"}
    </p>

    <div className="admin-stats-grid">
      <div className="admin-stat-card">
        <span>Total Projects</span>
        <h2>{selectedAdminUser.totalProjects}</h2>
      </div>
      <div className="admin-stat-card">
        <span>Total Documents</span>
        <h2>{selectedAdminUser.totalDocuments}</h2>
      </div>
    </div>

    <h3>Projects</h3>

    {selectedAdminUser.projects.length === 0 ? (
      <p>No projects found.</p>
    ) : (
      selectedAdminUser.projects.map((project) => (
        <div className="admin-user-card" key={project.id}>
          <div>
            <h3>{project.name}</h3>
            <p>Status: {project.status}</p>
            <p>Documents: {project.srs_documents.length}</p>
          </div>
        </div>
      ))
    )}
  </div>
)}

  {usersLoading ? (
    <p>Loading users...</p>
  ) : (
    <div className="admin-users-list">
      {adminUsers
        .filter((item) =>
          `${item.name} ${item.email}`
            .toLowerCase()
            .includes(userSearch.toLowerCase())
        )
        .map((item) => (
<div
  className="admin-user-card"
  key={item.id}
  onClick={() => openAdminUser(item.id)}
  style={{ cursor: "pointer" }}
>            <div>
              <h3>{item.name}</h3>
              <p>{item.email}</p>
              <small>
                Joined: {new Date(item.created_at).toLocaleDateString()}
              </small>
            </div>
          </div>
        ))}
    </div>
  )}
</section>
<section className="panel padded admin-users-panel">
  {selectedAdminProject ? (
    <div className="admin-user-details">
     <button
  type="button"
  className="admin-back-btn"
  onClick={() => setSelectedAdminProject(null)}
>
  ← Back to Projects
</button>
      <h2>{selectedAdminProject.name}</h2>

      <h3>Project Information</h3>

      <p>Owner: {selectedAdminProject.users?.name}</p>
      <p>Email: {selectedAdminProject.users?.email}</p>
      <p>Client Name: {selectedAdminProject.client_name || "N/A"}</p>
      <p>Project Type: {selectedAdminProject.project_type}</p>
      <p>Status: {selectedAdminProject.status}</p>
      <p>Progress: {selectedAdminProject.progress}%</p>

      <p>
        Deadline: {selectedAdminProject.deadline
          ? new Date(selectedAdminProject.deadline).toLocaleDateString()
          : "Not set"}
      </p>

      <h3>Client Idea / Description</h3>
      <p>{selectedAdminProject.client_idea || "No description available."}</p>

      <h3>Target Users</h3>
      <p>{selectedAdminProject.target_users || "Not specified"}</p>

      <h3>Technologies</h3>
      <p>{selectedAdminProject.technologies || "Not specified"}</p>

      <h3>Notes</h3>
      <p>{selectedAdminProject.notes || "No notes available."}</p>

      <h3>SRS Documents</h3>

      {selectedAdminProject.srs_documents.length === 0 ? (
        <p>No documents found.</p>
      ) : (
        selectedAdminProject.srs_documents.map((document) => (
          <div
  className="admin-user-card"
  key={document.id}
  onClick={() => openAdminDocument(document.id)}
  style={{ cursor: "pointer" }}
>
            <h3>{document.title}</h3>
            <p>Version: {document.version || 1}</p>
            <small>
              Created: {document.created_at
                ? new Date(document.created_at).toLocaleDateString()
                : "N/A"}
            </small>
          </div>
        ))
      )}
    </div>
  ) : (
    <>
      <div className="section-head">
        <div>
          <h2>Project Monitoring</h2>
          <p>View and monitor projects created by all users.</p>
        </div>
      </div>

      <input
        type="text"
        placeholder="Search by project name or owner..."
        value={projectSearch}
        onChange={(e) => setProjectSearch(e.target.value)}
      />

      {adminProjectDetailsLoading && <p>Loading project details...</p>}

      {projectsLoading ? (
        <p>Loading projects...</p>
      ) : (
        <div className="admin-users-list">
          {adminProjects
            .filter((project) =>
              `${project.name} ${project.users?.name || ""} ${project.users?.email || ""}`
                .toLowerCase()
                .includes(projectSearch.toLowerCase())
            )
            .map((project) => (
              <div
                className="admin-user-card"
                key={project.id}
                onClick={() => openAdminProject(project.id)}
                style={{ cursor: "pointer" }}
              >
                <div>
                  <h3>{project.name}</h3>
                  <p>Owner: {project.users?.name || "Unknown"}</p>
                  <p>Email: {project.users?.email || "N/A"}</p>
                  <p>Status: {project.status}</p>
                  <p>Progress: {project.progress}%</p>
                  <p>Documents: {project._count.srs_documents}</p>
                  <small>
                    Deadline: {project.deadline
                      ? new Date(project.deadline).toLocaleDateString()
                      : "Not set"}
                  </small>
                  <br />
                  <small>
                    Created: {project.created_at
                      ? new Date(project.created_at).toLocaleDateString()
                      : "N/A"}
                  </small>
                  <p><strong>Click to view details →</strong></p>
                </div>
              </div>
            ))}
        </div>
      )}
    </>
  )}
</section>
  <section className="panel padded admin-users-panel">
  {selectedAdminDocument ? (
    <div className="admin-user-details">
    <button
  type="button"
  className="admin-back-btn"
  onClick={() => setSelectedAdminDocument(null)}
>
  ← Back to Documents
</button>

      <h2>{selectedAdminDocument.title}</h2>

      <h3>Document Information</h3>
      <p>Project: {selectedAdminDocument.projects?.name || "Unknown"}</p>
      <p>Owner: {selectedAdminDocument.projects?.users?.name || "Unknown"}</p>
      <p>Email: {selectedAdminDocument.projects?.users?.email || "N/A"}</p>
      <p>Version: {selectedAdminDocument.version || 1}</p>

      <h3>Full SRS Content</h3>

   <div className="admin-srs-content">
  <ReactMarkdown>
    {typeof selectedAdminDocument.content === "string"
      ? selectedAdminDocument.content
      : selectedAdminDocument.content?.text || "No content available."}
  </ReactMarkdown>
</div>
    </div>
  ) : (
    <>
    <div className="section-head">
  <div>
    <h2>Document Monitoring</h2>
    <p>View SRS documents grouped by project.</p>
  </div>
</div>

<input
  type="text"
  placeholder="Search by project, owner or document..."
  value={documentSearch}
  onChange={(e) => setDocumentSearch(e.target.value)}
/>

{documentsLoading ? (
  <p>Loading documents...</p>
) : (
  <div className="admin-document-project-list">
    {Object.values(
      adminDocuments.reduce((groups, document) => {
        const projectId = document.projects?.id ?? `unknown-${document.id}`;

        if (!groups[projectId]) {
          groups[projectId] = {
            project: document.projects,
            documents: []
          };
        }

        groups[projectId].documents.push(document);
        return groups;
      }, {})
    )
      .filter((group) => {
        const searchText = `
          ${group.project?.name || ""}
          ${group.project?.users?.name || ""}
          ${group.project?.users?.email || ""}
          ${group.documents.map((doc) => doc.title).join(" ")}
        `.toLowerCase();

        return searchText.includes(documentSearch.toLowerCase());
      })
      .map((group) => (
        <div
          className="admin-document-project-card"
          key={group.project?.id || group.documents[0].id}
        >
          <div className="admin-document-project-info">
            <h3>{group.project?.name || "Unknown Project"}</h3>
            <p>Owner: {group.project?.users?.name || "Unknown"}</p>
            <p>Email: {group.project?.users?.email || "N/A"}</p>
          </div>

          <h4 className="admin-document-heading">
            SRS Documents ({group.documents.length})
          </h4>

          <div className="admin-document-grid">
            {group.documents.map((document) => (
              <button
                type="button"
                key={document.id}
                className="admin-document-card"
                onClick={() => openAdminDocument(document.id)}
              >
                <h3>{document.title}</h3>

                <p>Version: {document.version || 1}</p>

                <p>
                  Created: {document.created_at
                    ? new Date(document.created_at).toLocaleDateString()
                    : "N/A"}
                </p>

                <strong>View full document →</strong>
              </button>
            ))}
          </div>
        </div>
      ))}

    {adminDocuments.length === 0 && (
      <p>No documents found.</p>
    )}
  </div>
)}
    </>
  )}
  </section>
<section className="panel padded td-shell">
  {selectedTicket ? (
    <>
      <div className="td-topbar">
        <button
          type="button"
          className="td-back-btn"
          onClick={() => setSelectedTicket(null)}
        >
          ← Back to Tickets
        </button>

        <div className="td-title-row">
          <div>
            <h2>{selectedTicket.subject}</h2>
            <p className="td-subtitle">
              <span>{selectedTicket.category || "General Support"}</span>
              <span>•</span>
              <span
                className={`td-priority-pill priority-${(
                  selectedTicket.priority || "medium"
                ).toLowerCase()}`}
              >
                {selectedTicket.priority} Priority
              </span>
            </p>
          </div>

          <span
            className={`td-status-pill status-${(
              selectedTicket.status || "pending"
            )
              .toLowerCase()
              .replace(/\s+/g, "-")}`}
          >
            {selectedTicket.status}
          </span>
        </div>
      </div>

      {message && <div className="message notice">{message}</div>}

      <div className="td-grid">
        {/* Left: Conversation Thread + Inline Reply */}
        <div className="td-main">
          <div className="td-thread">
            <div className="td-msg td-msg-user">
              <div className="td-msg-head">
                <div className="td-avatar td-avatar-user">
                  {(selectedTicket.users?.name || "U")
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div>
                  <strong>{selectedTicket.users?.name || "Developer"}</strong>
                  <small>Original Request</small>
                </div>
              </div>
              <p>{selectedTicket.description}</p>
            </div>

            {(selectedTicket.replies || []).map((reply) => {
              const isAdmin = reply.sender_type === "admin";
              return (
                <div
                  className={`td-msg ${isAdmin ? "td-msg-admin" : "td-msg-user"}`}
                  key={reply.id}
                >
                  <div className="td-msg-head">
                    <div
                      className={`td-avatar ${
                        isAdmin ? "td-avatar-admin" : "td-avatar-user"
                      }`}
                    >
                      {isAdmin ? "🎧" : "U"}
                    </div>
                    <div>
                      <strong>
                        {isAdmin ? "Support Team" : selectedTicket.users?.name || "Developer"}
                      </strong>
                      <small>{isAdmin ? "Support Agent" : "User Reply"}</small>
                    </div>
                  </div>
                  <p>{reply.message}</p>
                </div>
              );
            })}
          </div>

          <form onSubmit={sendAdminReply} className="td-reply-box">
            <input
              type="text"
              placeholder="Write your reply..."
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              required
            />
            <button
              type="submit"
              className="td-send-btn"
              disabled={sendingReply}
            >
              {sendingReply ? "Sending..." : "Send Reply"}
            </button>
          </form>
        </div>

        {/* Right: Ticket Details Sidebar */}
        <aside className="td-sidebar">
          <h3>Ticket Details</h3>

          <div className="td-detail-row">
            <span>Ticket ID</span>
            <strong>#{selectedTicket.id}</strong>
          </div>

          <div className="td-detail-row">
            <span>Category</span>
            <strong>{selectedTicket.category || "General"}</strong>
          </div>

          <div className="td-detail-row">
            <span>User</span>
            <strong>{selectedTicket.users?.name || "Unknown User"}</strong>
          </div>

          <div className="td-detail-row">
            <span>Email</span>
            <strong className="td-email">
              {selectedTicket.users?.email || "No email"}
            </strong>
          </div>

          <div className="td-divider" />

          <label className="td-field">
            <span>Update Status</span>
            <select
              value={selectedTicket.status}
              onChange={(e) => updateAdminTicketStatus(e.target.value)}
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
              <option value="Closed">Closed</option>
            </select>
          </label>

          <label className="td-field">
            <span>Update Priority</span>
            <select
              value={selectedTicket.priority}
              onChange={(e) => updateAdminTicketPriority(e.target.value)}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </label>
        </aside>
      </div>
    </>
  ) : (
    <>
      <div className="td-list-head">
        <div>
          <h2>All Support Tickets</h2>
          <p>Review, prioritize, and respond to incoming developer requests.</p>
        </div>
        <span className="td-count-badge">{tickets.length} Total</span>
      </div>

      {message && <div className="message notice">{message}</div>}

      <div className="td-ticket-list">
        {loading ? (
          <p className="td-muted">Loading tickets...</p>
        ) : tickets.length === 0 ? (
          <p className="td-muted">No support tickets found.</p>
        ) : (
          tickets.map((ticket) => (
            <div
              className="td-ticket-card"
              key={ticket.id}
              onClick={() => openAdminTicket(ticket.id)}
            >
              <div className="td-ticket-card-left">
                <div className="td-ticket-card-title">
                  <h3>{ticket.subject}</h3>
                  <span className="td-ticket-id">#{ticket.id}</span>
                </div>
                <div className="td-ticket-meta">
                  <span>{ticket.users?.name || "Unknown User"}</span>
                  <span>•</span>
                  <span>{ticket.category || "General"}</span>
                </div>
              </div>

              <div className="td-ticket-card-right">
                <span
                  className={`td-status-pill status-${(
                    ticket.status || "pending"
                  )
                    .toLowerCase()
                    .replace(/\s+/g, "-")}`}
                >
                  {ticket.status}
                </span>
                <span
                  className={`td-priority-pill priority-${(
                    ticket.priority || "medium"
                  ).toLowerCase()}`}
                >
                  {ticket.priority} Priority
                </span>
                <span className="td-chevron" aria-hidden="true">›</span>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  )}
      </section>
    </section>
  </Layout>
  );
}
function Modal({ title, onClose, children }) { return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal" onMouseDown={(event) => event.stopPropagation()}><div className="section-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose}>×</button></div>{children}</div></div>; }
function PasswordToggleIcon({ visible }) {
  return visible ? (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
export default function App() {
  const [session, setSession] = useState(() => {
    const saved = sessionStorage.getItem("srs-session");
    return saved ? JSON.parse(saved) : null;
  });
  const [page, setPage] = useState("dashboard");
  const [projectId, setProjectId] = useState(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [welcomePercent, setWelcomePercent] = useState(0);

  const login = (value) => {
    saveAccountRegistry(value);
    sessionStorage.setItem("srs-token", value.token);
    sessionStorage.setItem("srs-session", JSON.stringify(value.user));
    setSession(value.user);
  };

  useEffect(() => {
    const handleAccountSwitch = (event) => {
      const result = event.detail;
      if (result?.user) setSession(result.user);
    };

    window.addEventListener("srs-account-switched", handleAccountSwitch);
    return () => window.removeEventListener("srs-account-switched", handleAccountSwitch);
  }, []);

  const logout = () => {
    if (!window.confirm("Log out of SRS AI? You can sign back in any time.")) return;
    sessionStorage.removeItem("srs-token");
    sessionStorage.removeItem("srs-session");
    sessionStorage.removeItem("showWelcomeScreen");
    sessionStorage.removeItem("srs-profile-menu-open");
    setShowWelcome(false);
    setSession(null);
  };

  const navigate = (next, id = null) => {
    setPage(next);
    setProjectId(id);
  };

  useEffect(() => {
    if (session && sessionStorage.getItem("showWelcomeScreen") === "false") {
      sessionStorage.removeItem("showWelcomeScreen");
      setShowWelcome(false);
      setWelcomePercent(0);

      const start = Date.now();
      const duration = 2500;
      const interval = setInterval(() => {
        const elapsed = Date.now() - start;
        const pct = Math.min(100, Math.round((elapsed / duration) * 100));
        setWelcomePercent(pct);
      }, 50);

      const timer = setTimeout(() => {
        clearInterval(interval);
        setShowWelcome(false);
      }, 3000);

      return () => {
        clearInterval(interval);
        clearTimeout(timer);
      };
    }
  }, [session]);

  if (!session) return <Auth onLogin={login} />;

 if (showWelcome) {
    const firstName = session.name ? session.name.split(" ")[0] : "there";
    const steps = [
      { label: "Syncing active SRS projects", threshold: 10 },
      { label: "Loading AI clarification engine", threshold: 45 },
      { label: "Workspace ready", threshold: 80 },
    ];

    return (
      <div className="welcome-splash-page">
        <div className="welcome-splash-card">
          <div className="welcome-splash-header">
            <div className="welcome-splash-logo">
              <span className="welcome-splash-badge">S</span>
              <span className="welcome-splash-brand">SRS AI</span>
            </div>
            <span className="welcome-splash-eyebrow">✦ WORKSPACE READY</span>
          </div>

          <h1>Welcome back, {firstName}!</h1>

          <div className="welcome-checklist" role="list">
            {steps.map((step) => {
              const done = welcomePercent >= step.threshold;
              return (
                <div
                  key={step.label}
                  className={`welcome-check-row ${done ? "done" : ""}`}
                  role="listitem"
                >
                  <span className="welcome-check-icon">
                    {done ? "✓" : "•"}
                  </span>
                  <span>{step.label}</span>
                </div>
              );
            })}
          </div>

          <div className="welcome-splash-bar">
            <div
              className="welcome-splash-fill"
              style={{ width: `${welcomePercent}%` }}
            />
          </div>
          <div className="welcome-splash-status">
            Loading workspace... {welcomePercent}%
          </div>

          <button
            type="button"
            className="welcome-skip-btn"
            onClick={() => setShowWelcome(false)}
          >
            Enter workspace now →
          </button>
        </div>
      </div>
    );
  }
  if (page === "project" && projectId) return <Project user={session} id={projectId} navigate={navigate} logout={logout} />;
  if (page === "templates") return <Templates user={session} navigate={navigate} logout={logout} />;
  if (page === "settings") return <Settings user={session} setUser={setSession} navigate={navigate} logout={logout} />;
  if (page === "notifications") return <NotificationHistory user={session} navigate={navigate} logout={logout} />;
  if (page === "practice") return <Practice user={session} navigate={navigate} logout={logout} />;
  if (page === "announcements") return <Announcements user={session} navigate={navigate} logout={logout} />;
  if (page === "about") return <AboutSRS user={session} navigate={navigate} logout={logout} />;
  if (page === "help") return <HelpSupport user={session} navigate={navigate} logout={logout} />;
  if (page === "admin-support") return <AdminSupport user={session} navigate={navigate} logout={logout} />;
  return <DashboardV2 user={session} navigate={navigate} logout={logout} openProject={(id) => navigate("project", id)} page={page === "projects" ? "projects" : "dashboard"} />;
}