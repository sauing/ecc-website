export type TournamentDetails = {
  id: string;
  name: string;
  date: string;
  description: string;
  fee: number;
  feeUnit: string;
  deadline: string;
  registrationUrl: string;
  venue: string;
  address: string;
  poster: { src: string; width: number; height: number };
};

export type TournamentRecord = TournamentDetails & { revision: number; published: boolean };
export const posterLimit = 900 * 1024;
export const bundledTournament: TournamentRecord = {
  id: "00000000-0000-4000-8000-000000030860",
  revision: 1,
  published: true,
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
};

export function parseTournament(form: FormData) {
  function field(key: string, limit: number) {
    const raw = form.get(key);
    const value = typeof raw === "string" ? raw.trim() : "";
    if (!value || value.length > limit) throw new Error("Complete all tournament details and check their length.");
    return value;
  }
  const event_date = field("date", 10);
  const deadline = field("deadline", 10);
  const validDate = (value: string) => {
    const date = new Date(value);
    return /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) && Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value;
  };
  if (!validDate(event_date) || !validDate(deadline) || deadline > event_date) {
    throw new Error("Choose valid dates. Registration must close on or before the tournament date.");
  }
  const fee = field("fee", 10);
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(fee)) throw new Error("Enter a fee in euros with up to two decimal places.");
  const registration_url = field("registrationUrl", 2048);
  const url = URL.canParse(registration_url) ? new URL(registration_url) : null;
  if (!url || url.protocol !== "https:" || url.username || url.password || !registration_url.startsWith("https://") ||
      /[\s\\]/.test(registration_url)) {
    throw new Error("Enter a registration link starting with https://.");
  }
  return {
    name: field("name", 120), event_date, deadline, fee: Number(fee),
    description: field("description", 1000), fee_unit: field("feeUnit", 40),
    registration_url, venue: field("venue", 120), address: field("address", 250),
  };
}
