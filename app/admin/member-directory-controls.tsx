"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { membersPerPage, type DirectoryProfile, type MemberDirectoryPage } from "../../lib/account/member-directory";
import { changeMemberProfile, loadMemberDirectory } from "./member-actions";
import s from "./admin.module.css";

export default function MemberDirectoryControls({ initial, initialPage }: { initial: MemberDirectoryPage; initialPage: number }) {
  const [result, setResult] = useState(initial);
  const [page, setPage] = useState(initialPage);
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState<{ profile: DirectoryProfile; operation: "update" | "delete" } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  function load(nextPage: number, nextSearch: string) {
    startTransition(async () => {
      try {
        setResult(await loadMemberDirectory(nextPage, nextSearch));
        setPage(nextPage);
        setSearch(nextSearch);
      } catch {
        setResult({ state: "unavailable" });
      }
    });
  }

  useEffect(() => {
    if (selection || pending) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) load(page, search);
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [page, search, selection, pending]);

  function select(profile: DirectoryProfile, operation: "update" | "delete") {
    setError("");
    setNotice("");
    setSelection({ profile, operation });
  }

  function submitChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || pending) return;
    const fields = new FormData(event.currentTarget);
    const { profile, operation } = selection;
    setError("");
    startTransition(async () => {
      try {
        const change = await changeMemberProfile(operation, profile, fields);
        if (change.error) { setError(change.error); return; }
        setSelection(null);
        setNotice(operation === "delete" ? "Profile deleted." : "Profile saved.");
        const updated = await loadMemberDirectory(page, search);
        if (updated.state === "ready" && updated.profiles.length === 0 && page > 1) {
          setPage(page - 1);
          setResult(await loadMemberDirectory(page - 1, search));
        } else {
          setResult(updated);
        }
      } catch {
        setError("The request could not be completed. Refresh the list to check the latest details.");
      }
    });
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = new FormData(event.currentTarget).get("query");
    if (!pending && !selection && typeof term === "string") load(1, term.trim());
  }

  const editable = result.state === "ready" && result.editable;
  const controlsDisabled = !editable || pending || Boolean(selection);

  return (
    <section className={s.panel} aria-labelledby="member-directory">
      <div className={s.sectionHead}>
        <h2 id="member-directory">Member directory</h2>
        <button type="button" className={s.textButton} disabled={pending || Boolean(selection)} onClick={() => load(page, search)}>Refresh list</button>
      </div>
      <p>Contact details saved in My ECC.</p>
      <form className={s.memberSearch} onSubmit={submitSearch} role="search">
        <label className={s.field}>Search members<input type="search" name="query" placeholder="Name, email or phone" maxLength={160} defaultValue={search} disabled={!editable || Boolean(selection)} /></label>
        <button className={s.primary} disabled={controlsDisabled}>Search</button>
      </form>
      {result.state === "setup" && <p role="status">The directory is waiting for its Supabase update.</p>}
      {result.state === "unavailable" && <p role="alert">The directory could not be loaded. Try refreshing the list.</p>}
      {result.state === "ready" && !editable && <p role="status">Search, Edit and Delete will be available after the Supabase update.</p>}
      {notice && <p role="status">{notice}</p>}
      {selection && (
        <form className={`${s.form} ${s.memberEdit}`} onSubmit={submitChange} aria-label={selection.operation === "delete" ? "Confirm profile deletion" : "Edit member profile"}>
          <h3>{selection.operation === "delete" ? "Delete member profile?" : "Edit member profile"}</h3>
          {selection.operation === "update" ? (
            <>
              <p>Sign-in email: {selection.profile.email}</p>
              <label className={s.field}>Name<input name="fullName" defaultValue={selection.profile.fullName} maxLength={160} required disabled={pending} /></label>
              <label className={s.field}>Phone<input name="phone" type="tel" defaultValue={selection.profile.phone} maxLength={40} required disabled={pending} /></label>
              <label className={s.field}>Address<textarea name="address" defaultValue={selection.profile.address} maxLength={500} required rows={3} disabled={pending} /></label>
            </>
          ) : <p>This permanently deletes the saved My ECC profile for <strong>{selection.profile.fullName}</strong>. Their sign-in account stays active.</p>}
          {error && <p role="alert">{error}</p>}
          <div className={s.memberEditActions}>
            <button type="submit" className={s.primary} disabled={pending}>{selection.operation === "delete" ? "Delete profile" : "Save changes"}</button>
            <button type="button" className={s.textButton} disabled={pending} onClick={() => { setSelection(null); load(page, search); }}>Cancel</button>
          </div>
        </form>
      )}
      {result.state === "ready" && (
        <>
          {result.profiles.length > 0 ? (
            <div className={`${s.tableScroll} ${s.memberTable}`} role="region" aria-label="Member contact details" tabIndex={0}>
              <table>
                <thead>
                  <tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Phone</th><th scope="col">Address</th><th scope="col">Actions</th></tr>
                </thead>
                <tbody>
                  {result.profiles.map(profile => (
                    <tr key={profile.userId}>
                      <td><strong>{profile.fullName}</strong></td>
                      <td>{profile.email}</td>
                      <td>{profile.phone}</td>
                      <td className={s.memberAddress}>{profile.address}</td>
                      <td><div className={s.memberEditActions}>
                        <button className={s.textButton} type="button" aria-label={`Edit ${profile.fullName}`} disabled={controlsDisabled} onClick={() => select(profile, "update")}>Edit</button>
                        <button className={s.textButton} type="button" aria-label={`Delete ${profile.fullName}`} disabled={controlsDisabled} onClick={() => select(profile, "delete")}>Delete</button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p>{search ? "No members match your search." : page === 1 ? "No My ECC profiles have been completed yet." : "There are no profiles on this page."}</p>}
          {(page > 1 || result.hasNext) && (
            <nav className={s.memberPagination} aria-label="Member directory pages">
              {page > 1 && <button className={s.textButton} disabled={pending || Boolean(selection)} onClick={() => load(page - 1, search)}>← Previous</button>}
              <span>{result.profiles.length ? `${(page - 1) * membersPerPage + 1}–${(page - 1) * membersPerPage + result.profiles.length}` : `Page ${page}`}</span>
              {result.hasNext && <button className={s.textButton} disabled={pending || Boolean(selection)} onClick={() => load(page + 1, search)}>Next →</button>}
            </nav>
          )}
        </>
      )}
    </section>
  );
}
