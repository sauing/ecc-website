import { readAdminTournaments } from "../../lib/supabase/tournaments";
import TournamentCard from "../tournaments/tournament-card";
import TournamentForm from "./tournament-form";
import DeleteTournament from "./delete-tournament";
import s from "./admin.module.css";

export default async function TournamentManager() {
  const { state, tournaments } = await readAdminTournaments();
  return (
    <section className={s.tournamentList} aria-label="Manage tournaments">
      <div className={s.sectionHead}>
        {state === "ready" && <TournamentForm />}
        <a className={s.primary} href="/tournaments">View public page →</a>
      </div>
      {state === "setup" && <p role="status">Creating and editing tournaments requires the ECC tournament database update.</p>}
      {state === "unavailable" && <p role="alert">Tournaments could not be loaded. Refresh the page to try again.</p>}
      {state === "ready" && !tournaments.length && <p>No tournaments yet. Create your first tournament above.</p>}
      {tournaments.map(tournament => (
        <section key={tournament.id} className={s.tournamentEntry} aria-label={tournament.name}>
          <div className={s.sectionHead}>
            <strong>{tournament.published ? "Published" : "Draft · Only admins can see this tournament"}</strong>
            {state === "ready" && (
              <div className={s.programmeActions}>
                <TournamentForm tournament={tournament} />
                <DeleteTournament key={tournament.revision} tournament={tournament} />
              </div>
            )}
          </div>
          <TournamentCard tournament={tournament} preview={!tournament.published} />
        </section>
      ))}
    </section>
  );
}
