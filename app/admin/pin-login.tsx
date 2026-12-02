"use client";
import { useState, type FormEvent } from "react";
import s from "./admin.module.css";
export default function PinLogin() {
  const [status, setStatus] = useState<"checking" | "ready" | "setup" | "unavailable">("checking");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function toggle() {
    if (open) { setOpen(false); return; }
    setOpen(true);
    setStatus("checking");
    try {
      const response = await fetch("/auth/pin", { cache: "no-store" });
      if (!response.ok) { setStatus("unavailable"); return; }
      const result = await response.json();
      setStatus(result.available ? "ready" : "setup");
    } catch { setStatus("unavailable"); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = event.currentTarget;
    try {
      const response = await fetch("/auth/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "login", pin: new FormData(form).get("pin") }) });
      const result = await response.json();
      form.reset();
      if (!response.ok) { setError(result.error ?? "PIN not accepted. Use your password."); return; }
      window.location.assign("/admin");
    } catch { setError("Could not connect. Please try again or use your password."); }
    finally { setBusy(false); }
  }
  return <div className={s.pinSection}>
    <button type="button" className={s.secondaryLogin} aria-expanded={open} onClick={toggle}>Sign in with PIN</button>
    {open && status === "checking" && <p role="status">Checking PIN sign-in…</p>}
    {open && status === "setup" && <p>Sign in with your password and tick “Use my admin PIN on this private browser.” If you haven’t created a PIN yet, open Account & security after signing in.</p>}
    {open && status === "unavailable" && <p role="status">PIN sign-in is temporarily unavailable. Use your website password.</p>}
    {open && status === "ready" && <form className={s.form} onSubmit={submit}><label className={s.field}>Six-digit ECC PIN<input type="password" name="pin" inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" minLength={6} maxLength={6} required disabled={busy}/></label>{error && <p role="alert" className={s.error}>{error}</p>}<button className={s.primary} disabled={busy}>{busy ? "Signing in…" : "Sign in →"}</button></form>}
  </div>;
}
