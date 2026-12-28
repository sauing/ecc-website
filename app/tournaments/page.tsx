import TeamHeader from "../teams/team-header";
import TournamentCard, { type PublishedTournament } from "./tournament-card";
import { Hero } from "./ui";
import s from "./tournaments.module.css";

const publishedTournaments: PublishedTournament[] = [
  {
    id: "ecl-indoor-2027",
    name: "ECL 15th Edition Indoor Tournament",
    poster: { src: "/images/ecl-indoor-2027.webp", width: 1043, height: 1469 },
    date: "2027-01-23",
    description: "Indoor cricket with six players per team and five overs per side. Cash prizes go to the winners and runners-up, with individual awards for best batter, best bowler and MVP.",
    fee: 150,
    feeUnit: "per team",
    deadline: "2027-01-16",
    registrationUrl: "https://sportsplus.app/org/3652/tournament/30860/registration/tournament-info?selectedTeamTournamentsList=null&isTest=0",
    venue: "Sporthal Frits Philips",
    address: "Avignonlaan 1, 5627 GA Eindhoven",
  },
];

const singleEvent = publishedTournaments.length === 1 ? publishedTournaments[0] : null;
export const metadata = {
  title: `${singleEvent?.name ?? "Tournaments"} | Eindhoven Cricket Club`,
  description: singleEvent?.description ?? "Find tournament dates, venues, entry fees and registration links at Eindhoven Cricket Club.",
};

export default function Page() {
  return (
    <>
      <TeamHeader />
      <main className={s.page}>
        <Hero title="Tournaments" kicker="Eindhoven Cricket Club" />
        <div className={`${s.container} ${s.tournamentDetails}`}>
          {publishedTournaments.map(tournament => (
            <TournamentCard key={tournament.id} tournament={tournament} />
          ))}
        </div>
      </main>
    </>
  );
}
