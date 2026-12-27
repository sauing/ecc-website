import { programmeDates, sportsPlusRegistrationLink, sportsPlusRegistrationUrl } from "../../lib/membership-programmes";
import { readPublicProgrammes } from "../../lib/supabase/programmes";
import TeamHeader from "../teams/team-header";
import s from "./membership.module.css";

export const metadata = { title: "Membership | Eindhoven Cricket Club", description: "Explore Eindhoven Cricket Club’s membership programmes, season dates and fees." };
export const revalidate = 0;

export default async function MembershipPage() {
  const { programmes, state } = await readPublicProgrammes();
  return <><TeamHeader /><main className={s.page}>
    <section className={s.hero}>
      <div className={s.heroCopy}><span className={s.eyebrow}>Your club. Your cricket.</span><h1>MEMBERSHIP</h1><p>Find your place at Eindhoven Cricket Club.</p></div>
      <img className={s.watermark} src="/images/ecc-logo.png" alt="" aria-hidden="true" />
    </section>
    <section className={s.content} aria-labelledby="programmes-heading">
      <div className={s.sectionHeading}><div><span className={s.eyebrow}>Registration programmes</span><h2 id="programmes-heading">Find your cricket at ECC.</h2></div></div>
      <p className={s.notice}>Choose a programme below to register and pay on SportsPlus. Sign in if prompted. SportsPlus handles your confirmation.</p>
      {state === "unavailable" && <p role="status">The catalogue is temporarily unavailable.</p>}
      {state === "ready" && !programmes.length && <p>No membership programmes are currently listed.</p>}
      <div className={s.grid}>{programmes.map((programme) => (
        <article className={s.card} key={programme.id}>
        <div className={s.cardTop}>{programme.tag}</div>
        <h3>{programme.title}</h3><p>{programme.description}</p>
        <dl><dt>Programme dates</dt><dd>{programmeDates(programme)}</dd><dt>Fee</dt><dd>{programme.fee || "To be confirmed"}</dd></dl>
        <a className={s.register} href={sportsPlusRegistrationLink(programme.title)} aria-label={`Register for ${programme.title}`}>Register</a>
        </article>
      ))}</div>
      {programmes.length === 0 && <p className={s.source}><a href={sportsPlusRegistrationUrl}>Sign in to SportsPlus ↗</a></p>}
    </section>
  </main></>;
}
