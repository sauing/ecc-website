import TeamHeader from "../teams/team-header";
import { readPublicTournaments } from "../../lib/supabase/tournaments";
import TournamentCard from "./tournament-card";
import { Hero } from "./ui";
import s from "./tournaments.module.css";

export const revalidate = 60;

export async function generateMetadata() {
  const { tournaments } = await readPublicTournaments();
  const singleEvent = tournaments.length === 1 ? tournaments[0] : null;
  return {
    title: `${singleEvent?.name ?? "Tournaments"} | Eindhoven Cricket Club`,
    description: singleEvent?.description ?? "Find tournament dates, venues, entry fees and registration links at Eindhoven Cricket Club.",
  };
}

export default async function Page() {
  const { tournaments, state } = await readPublicTournaments();
  return (
    <>
      <TeamHeader />
      <main className={s.page}>
        <Hero title="Tournaments" kicker="Eindhoven Cricket Club" />
        <div className={`${s.container} ${s.tournamentDetails}`}>
          {state === "unavailable" && <p role="status">Tournaments are temporarily unavailable. Please try again shortly.</p>}
          {state === "ready" && !tournaments.length && <p>No tournaments are currently listed.</p>}
          {tournaments.map(tournament => <TournamentCard key={tournament.id} tournament={tournament} />)}
        </div>
      </main>
    </>
  );
}
