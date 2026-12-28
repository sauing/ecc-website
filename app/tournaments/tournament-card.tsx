import { money, type Tournament } from "./data";
import s from "./tournaments.module.css";

export type PublishedTournament = Pick<
  Tournament,
  "id" | "name" | "date" | "description" | "fee" | "deadline"
> & {
  poster: { src: string; width: number; height: number };
  feeUnit: string;
  registrationUrl: string;
  venue: string;
  address: string;
};

const eventDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" });
const posterDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
const deadlineDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

export default function TournamentCard({ tournament }: { tournament: PublishedTournament }) {
  const headingId = `tournament-name-${tournament.id}`;
  const date = new Date(tournament.date);

  return (
    <article className={s.featured} aria-labelledby={headingId}>
      <img
        className={s.featurePhoto}
        src={tournament.poster.src}
        width={tournament.poster.width}
        height={tournament.poster.height}
        alt={`Poster for the ${tournament.name} on ${posterDate.format(date)}`}
      />
      <div className={s.featureCopy}>
        <h2 id={headingId}>{tournament.name}</h2>
        <div className={s.meta}>
          <time dateTime={tournament.date}>{eventDate.format(date)}</time>
        </div>
        <p>{tournament.description}</p>
        <div className={s.feeRow}>
          <div>
            <strong>{money(tournament.fee)} <small>{tournament.feeUnit}</small></strong>
            <span>Entry fee</span>
          </div>
          <div>
            <strong>
              <time dateTime={tournament.deadline}>{deadlineDate.format(new Date(tournament.deadline))}</time>
            </strong>
            <span>Registration deadline</span>
          </div>
        </div>
        <div className={s.actions}>
          <a className={s.primary} href={tournament.registrationUrl} aria-label={`Register for ${tournament.name}`}>
            Register <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
      <div className={s.tournamentVenue}>
        <strong>{tournament.venue}</strong>
        <span>{tournament.address}</span>
      </div>
    </article>
  );
}
