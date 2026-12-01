export type ProgrammeDetails = {
  title: string;
  tag: string;
  description: string;
  starts_on: string;
  ends_on: string;
  fee: string;
};

export type Programme = ProgrammeDetails & { id: string };

export const sportsPlusRegistrationUrl = "https://sportsplus.app/my/sports/login?oi=3652";

// Programme titles are shared by the bundled catalogue and the Supabase seed.
const sportsPlusProgrammeIds = new Map([
  ["Junior winter season (2026–2027) — Softball", "32549"],
  ["Junior winter season (2026–2027) — Leather ball", "32548"],
  ["Student Membership Season 2027", "32871"],
  ["T20 Membership Season 2027", "32870"],
  ["Practice Membership Season 2027", "32869"],
  ["Senior Annual Membership Season 2027", "32867"],
]);

export function sportsPlusRegistrationLink(title: string) {
  const programmeId = sportsPlusProgrammeIds.get(title);
  return programmeId
    ? `https://sportsplus.app/org/3652/program/${programmeId}/registration/athlete-info?isTest=0`
    : sportsPlusRegistrationUrl;
}

// Snapshot used until the Supabase catalogue migration is applied.
// Sources: https://eindhovencc.com/registration and the junior listings on the club homepage.
const season = { tag: "Seniors Competitive", starts_on: "2026-10-31", ends_on: "2027-10-31" };
export const initialProgrammes: Programme[] = [
  { ...season, id: "32869", title: "Practice Membership Season 2027", description: "Practice sessions for the 2026–27 season, including indoor winter sessions for seniors.", fee: "€180" },
  { ...season, id: "32867", title: "Senior Annual Membership Season 2027", description: "2027 KNCB season registration and indoor winter practice for seniors.", fee: "€300 early bird until 15 December, then €330 or more" },
  { ...season, id: "32871", title: "Student Membership Season 2027", description: "KNCB competition and indoor winter practice for full-time students under 23.", fee: "€180" },
  { ...season, id: "32870", title: "T20 Membership Season 2027", description: "KNCB T20 competition and indoor winter practice for seniors.", fee: "€200 early bird, then €230 or more" },
  { id: "junior-winter-softball", title: "Junior winter season (2026–2027) — Softball", tag: "Juniors Competitive", description: "Indoor softball cricket on Saturdays, 2–4 pm at Gymzaal Vlokhovenseweg. Check the session dates with ECC before attending.", starts_on: "2026-10-31", ends_on: "2027-03-20", fee: "" },
  { id: "junior-winter-leather-ball", title: "Junior winter season (2026–2027) — Leather ball", tag: "Juniors Competitive", description: "Indoor leather-ball cricket on Wednesdays, 6:30–8:30 pm at Indoor Sportcentrum Eindhoven.", starts_on: "2026-10-28", ends_on: "2027-03-17", fee: "" },
];

export function programmeDates(programme: ProgrammeDetails) {
  const format = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
  return `${format.format(new Date(programme.starts_on))} – ${format.format(new Date(programme.ends_on))}`;
}

export function parseProgramme(input: FormData): ProgrammeDetails | null {
  const field = (name: keyof ProgrammeDetails) => String(input.get(name) ?? "").trim();
  const title = field("title");
  const tag = field("tag");
  const description = field("description");
  const fee = field("fee");
  const starts_on = field("starts_on");
  const ends_on = field("ends_on");
  const isDate = (value: string) => {
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  if (!title || title.length > 120 || !tag || tag.length > 80 || !description || description.length > 1000 || fee.length > 180) return null;
  if (!isDate(starts_on) || !isDate(ends_on) || ends_on < starts_on) return null;
  return { title, tag, description, starts_on, ends_on, fee };
}
