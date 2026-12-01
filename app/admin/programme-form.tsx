"use client";

import { useActionState } from "react";
import { saveProgramme } from "./programme-actions";
import s from "./admin.module.css";

export default function ProgrammeForm({ programme }: { programme?: { id: string; title: string } }) {
  const [error, action, pending] = useActionState(saveProgramme, "");
  if (programme) {
    return (
      <form action={action} onSubmit={(event) => {
        if (!window.confirm(`Delete “${programme.title}” from both the admin and public catalogue?`)) event.preventDefault();
      }}>
        <input type="hidden" name="operation" value="delete" />
        <input type="hidden" name="id" value={programme.id} />
        <button className={s.textButton} type="submit" disabled={pending} aria-label={`Delete ${programme.title}`}>
          {pending ? "Deleting…" : "Delete programme"}
        </button>
        {error && <p className={s.error} role="alert">{error}</p>}
      </form>
    );
  }

  return (
    <details className={s.programmeCreate}>
      <summary>Create programme</summary>
      <form className={s.form} action={action}>
        <input type="hidden" name="operation" value="create" />
        <label className={s.field}>Programme name<input name="title" required maxLength={120} /></label>
        <label className={s.field}>Category<input name="tag" required maxLength={80} /></label>
        <label className={s.field}>Description<textarea name="description" rows={3} required maxLength={1000} /></label>
        <label className={s.field}>Start date<input name="starts_on" type="date" required /></label>
        <label className={s.field}>End date<input name="ends_on" type="date" required /></label>
        <label className={s.field}>Fee details (optional)<input name="fee" maxLength={180} placeholder="e.g. €180" /></label>
        {error && <p className={s.error} role="alert">{error}</p>}
        <button className={s.primary} type="submit" disabled={pending}>{pending ? "Creating…" : "Publish programme"}</button>
      </form>
    </details>
  );
}
