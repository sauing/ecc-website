"use client";
import { useState, type FormEvent } from "react";
import s from "./admin.module.css";
export default function PasswordLogin({ pinConfigured = false }: { pinConfigured?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = event.currentTarget;
    const fields = new FormData(form);
    try {
      const response = await fetch("/auth/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: fields.get("email"), password: fields.get("password"), approvePinBrowser: fields.has("approvePinBrowser") }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "Sign-in could not be completed."); return; }
      form.reset(); window.location.assign(result.pinBrowserApproved === false ? "/admin?section=security" : "/login");
    } catch { setError("Could not connect. Please try again."); }
    finally { setBusy(false); }
  }
  return <form className={s.form} onSubmit={submit}>
    <label className={s.field}>Club email<input type="email" name="email" autoComplete="username" required maxLength={254} disabled={busy}/></label>
    <label className={s.field}>Password<input type={show ? "text" : "password"} name="password" autoComplete="current-password" required maxLength={1024} disabled={busy}/></label>
    <button className={s.textButton} type="button" aria-pressed={show} onClick={() => setShow(!show)}>{show ? "Hide password" : "Show password"}</button>
    {pinConfigured && <label><input type="checkbox" name="approvePinBrowser" disabled={busy}/> Use my admin PIN on this private browser</label>}
    {error && <p role="alert" className={s.error}>{error}</p>}
    <button className={s.primary} disabled={busy}>{busy ? "Signing in…" : "Sign in →"}</button>
    <a className={s.recoveryLink} href="/forgot-password">Forgot your password?</a>
  </form>;
}
