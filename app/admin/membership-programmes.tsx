import { programmeDates } from "../../lib/membership-programmes";
import { readProgrammes } from "../../lib/supabase/programmes";
import ProgrammeForm from "./programme-form";
import s from "./admin.module.css";

export default async function MembershipProgrammes() {
  const { programmes, state } = await readProgrammes();
  return (
    <section className={s.panel} aria-labelledby="programme-catalogue">
      <div className={s.sectionHead}>
        <h2 id="programme-catalogue">Programme catalogue</h2>
        <div className={s.programmeActions}>
          <button className={s.programmeDisabled} type="button" disabled aria-describedby="membership-management-status">
            Manage memberships
          </button>
          {state !== "ready" && (
            <button className={s.programmeDisabled} type="button" disabled>Create programme</button>
          )}
          <a className={s.primary} href="/membership">View public catalogue →</a>
        </div>
      </div>
      <p id="membership-management-status">SportsPlus currently handles member registrations and payments. Programme editing in the ECC admin portal is coming later.</p>
      {state === "setup" && <p role="status">This catalogue is read-only until the membership programmes migration is applied in Supabase.</p>}
      {state === "unavailable" && <p role="alert">The programme catalogue could not be loaded. Try again shortly.</p>}
      {state === "ready" && <ProgrammeForm />}
      {state === "ready" && !programmes.length && <p>No programmes have been published.</p>}
      <ul className={s.programmeList} role="list">
        {programmes.map((programme) => (
          <li key={programme.id} className={s.programmeRow}>
            <div>
              <span className={s.programmeCategory}>{programme.tag}</span>
              <h3>{programme.title}</h3>
              <p>{programme.description}</p>
            </div>
            <div>
              <span className={s.programmeCategory}>Programme dates</span>
              <p>{programmeDates(programme)}</p>
              <p>{programme.fee || "Fee to be confirmed"}</p>
              <div className={s.programmeActions}>
                <button className={s.programmeDisabled} type="button" disabled aria-label={`Edit programme: ${programme.title}`} aria-describedby="membership-management-status">
                  Edit programme
                </button>
                {state === "ready" ? (
                  <ProgrammeForm programme={programme} />
                ) : (
                  <button className={s.programmeDisabled} type="button" disabled aria-label={`Delete programme: ${programme.title}`}>
                    Delete programme
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
