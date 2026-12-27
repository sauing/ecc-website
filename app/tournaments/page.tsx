import TeamHeader from "../teams/team-header";
import { Hero } from "./ui";
import s from "./tournaments.module.css";

const tournament = {
  name: "ECL 15th Edition Indoor Tape Ball Tournament",
  date: "2027-01-23",
  registrationDeadline: "2027-01-16",
  registrationUrl: "https://sportsplus.app/org/3652/tournament/30860/registration/tournament-info?selectedTeamTournamentsList=null&isTest=0",
};

export const metadata = {
  title: "ECL Indoor Tape Ball Tournament | Eindhoven Cricket Club",
  description: "Join the 15th edition of ECC’s indoor tape ball tournament on 23 January 2027 at Sporthal Frits Philips in Eindhoven.",
};

export default function Page() {
  return (
    <>
      <TeamHeader />
      <main className={s.page}>
        <Hero title="Tournaments" kicker="Eindhoven Cricket Club" />
        <div className={`${s.container} ${s.tournamentDetails}`}>
          <article className={s.featured} aria-labelledby="tournament-name">
            <img className={s.featurePhoto} src="/images/stats/ecc-batting.webp" alt="Eindhoven Cricket Club players in action" />
            <div className={s.featureCopy}>
              <h2 id="tournament-name">{tournament.name}</h2>
              <div className={s.meta}>
                <time dateTime={tournament.date}>Saturday, 23 January 2027</time>
              </div>
              <p>Indoor Sixit ball cricket with six players per team and five overs per side. Cash prizes go to the winners and runners-up, with individual awards for best batter, best bowler and MVP.</p>
              <div className={s.feeRow}>
                <div><strong>€150 <small>per team</small></strong><span>Entry fee</span></div>
                <div><strong><time dateTime={tournament.registrationDeadline}>16 January</time></strong><span>Registration deadline</span></div>
              </div>
              <div className={s.actions}>
                <a className={s.primary} href={tournament.registrationUrl}>Register <span aria-hidden="true">↗</span></a>
              </div>
            </div>
            <div className={s.tournamentVenue}>
              <strong>Sporthal Frits Philips</strong>
              <span>Avignonlaan 1, 5627 GA Eindhoven</span>
            </div>
          </article>
        </div>
      </main>
    </>
  );
}
