"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { posterLimit, type TournamentRecord } from "../../lib/tournaments";
import { saveTournament } from "./tournament-actions";
import s from "./admin.module.css";

export default function TournamentForm({ tournament }: { tournament?: TournamentRecord }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<{ id: string; revision: number } | null>(null);
  const title = tournament ? "Edit tournament" : "Create tournament";

  function openForm() {
    setError("");
    setNotice("");
    setEditing({ id: tournament?.id ?? crypto.randomUUID(), revision: tournament?.revision ?? 0 });
    dialog.current?.showModal();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !editing) return;
    const fields = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    const file = fields.get("poster");
    if (file instanceof File && file.size > posterLimit) {
      setError("Choose a poster under 900 KB.");
      return;
    }
    setError("");
    startTransition(async () => {
      try {
        const message = await saveTournament(editing.id, editing.revision, fields);
        if (message) {
          setError(message);
          return;
        }
        dialog.current?.close();
        setNotice(fields.get("action") === "draft" ? "Draft saved." : "Tournament published.");
      } catch {
        setError("The request failed. Refresh the page to check whether the tournament was saved.");
      }
    });
  }

  return (
    <div>
      <button className={s.primary} type="button" onClick={openForm}
        aria-label={tournament ? `Edit tournament: ${tournament.name}` : title}>{title}</button>
      {notice && <p role="status" className={s.success}>{notice}</p>}
      <dialog ref={dialog} className={s.dialog} aria-label={title} onClose={() => setEditing(null)} onCancel={event => {
        if (pending) event.preventDefault();
      }}>
        <div className={s.dialogHeader}><h2>{title}</h2></div>
        {editing && <form method="post" className={s.form} onSubmit={submit}>
          <label className={s.field}>Tournament name
            <input name="name" required maxLength={120} defaultValue={tournament?.name} />
          </label>
          <div className={s.formGrid}>
            <label className={s.field}>Tournament date
              <input name="date" type="date" required defaultValue={tournament?.date} />
            </label>
            <label className={s.field}>Registration deadline
              <input name="deadline" type="date" required defaultValue={tournament?.deadline} />
            </label>
            <label className={s.field}>Entry fee (€)
              <input name="fee" type="number" step="0.01" min={0} max={9999999.99} required defaultValue={tournament?.fee} />
            </label>
            <label className={s.field}>Fee applies
              <input name="feeUnit" required maxLength={40} defaultValue={tournament?.feeUnit ?? "per team"} />
            </label>
          </div>
          <label className={s.field}>Description
            <textarea name="description" rows={4} required maxLength={1000} defaultValue={tournament?.description} />
          </label>
          <label className={s.field}>Venue
            <input name="venue" required maxLength={120} defaultValue={tournament?.venue} />
          </label>
          <label className={s.field}>Address
            <input name="address" required maxLength={250} defaultValue={tournament?.address} />
          </label>
          <label className={s.field}>Registration link
            <input name="registrationUrl" type="url" required maxLength={2048} placeholder="https://" defaultValue={tournament?.registrationUrl} />
          </label>
          <label className={s.field}>{tournament ? "Replace poster (optional)" : "Tournament poster"} · JPG, PNG or WebP up to 900 KB
            <input name="poster" type="file" accept="image/jpeg,image/png,image/webp" required={!tournament} />
          </label>
          {error && <p role="alert" className={s.error}>{error}</p>}
          <div className={s.formActions}>
            <button type="button" disabled={pending} onClick={() => dialog.current?.close()}>Cancel</button>
            {!tournament?.published && <button type="submit" name="action" value="draft" disabled={pending}>Save draft</button>}
            <button type="submit" className={s.primary} name="action" value="publish" disabled={pending}>
              {pending ? "Saving…" : tournament?.published ? "Publish changes" : "Publish tournament"}
            </button>
          </div>
        </form>}
      </dialog>
    </div>
  );
}
