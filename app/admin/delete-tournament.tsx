"use client";

import { useRef, useState, useTransition } from "react";
import type { TournamentRecord } from "../../lib/tournaments";
import { deleteTournament } from "./tournament-actions";
import s from "./admin.module.css";

export default function DeleteTournament({ tournament }: { tournament: TournamentRecord }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function confirmDelete() {
    if (pending) return;
    setError("");
    startTransition(async () => {
      try {
        const message = await deleteTournament(tournament.id, tournament.revision);
        if (message) setError(message);
        else dialog.current?.close();
      } catch {
        setError("Refresh the list to check whether the tournament was deleted.");
      }
    });
  }

  return (
    <>
      <button type="button" className={s.textButton} aria-label={`Delete tournament: ${tournament.name}`}
        onClick={() => { setError(""); dialog.current?.showModal(); }}>
        Delete tournament
      </button>
      <dialog ref={dialog} className={s.dialog} aria-label="Delete tournament"
        onCancel={event => { if (pending) event.preventDefault(); }}>
        <div className={s.dialogHeader}><h2>Delete tournament?</h2></div>
        <p>
          Permanently delete <strong>{tournament.name}</strong> ({tournament.date})?
          {tournament.published && " This will also remove it from the public tournament page."}
        </p>
        <p>This action can’t be undone.</p>
        {error && <p className={s.error} role="alert">{error}</p>}
        <div className={s.formActions}>
          <button type="button" disabled={pending} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" className={`${s.primary} ${s.deleteTournament}`} disabled={pending} onClick={confirmDelete}>
            {pending ? "Deleting…" : "Confirm deletion"}
          </button>
        </div>
      </dialog>
    </>
  );
}
