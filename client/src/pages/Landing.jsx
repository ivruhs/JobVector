import { Link } from "react-router";
import { Wordmark } from "../components/Wordmark";
import { EvidenceMap, Ruler, RulerKey } from "../components/EvidenceMap";
import { useInView } from "../lib/useInView";
import { Overprint } from "../components/Overprint";
import { useSession } from "../lib/session";
import { sampleGaps, sampleReport, sampleSheet } from "../lib/sample";
import { SEVERITY_LABEL } from "../lib/format";

const REPO_URL = "https://github.com/ivruhs/JobVector";

function Bar() {
  const { user } = useSession();
  return (
    <header className="bar">
      <div className="container bar__inner">
        <Link to="/" className="bar__home" aria-label="JobVector, home">
          <Wordmark />
        </Link>
        <nav className="bar__end" aria-label="Main">
          <a className="bar__link" href="#how">
            How it works
          </a>
          {user ? (
            <Link to="/reports" className="btn btn--quiet btn--small">
              Your reports
            </Link>
          ) : (
            <>
              <Link to="/login" className="bar__link">
                Sign in
              </Link>
              <Link to="/register" className="btn btn--quiet btn--small">
                Create account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  const { user } = useSession();
  return (
    <section className="hero">
      <div className="container hero__grid">
        <div className="hero__text">
          <h1>
            Your{" "}
            <span className="nobreak">
              <span className="misreg" data-text="resume">
                resume
              </span>
              ,
            </span>{" "}
            read against the posting.
          </h1>
          <p className="lead">Each job requirement, matched to the resume line that proves it.</p>
          <div className="hero__actions">
            <Link to={user ? "/reports/new" : "/register"} className="btn">
              Analyse your resume
            </Link>
            {!user && (
              <Link to="/login" className="btn btn--quiet">
                Sign in
              </Link>
            )}
          </div>
          <p className="hero__terms">Free to use. PDF resumes up to 5&nbsp;MB.</p>
        </div>

        <figure className="hero__visual" data-slot="hero-report" data-kind="product">
          <div className="sample-head" data-keep>
            <p className="sample-head__role">
              {sampleReport.role.title}
              <span>{sampleReport.role.company}</span>
            </p>
            <p className="sample-head__score">
              <Overprint value={sampleReport.fitScore} size="medium" />
              <span>{sampleReport.fitBand}</span>
            </p>
          </div>
          <EvidenceMap
            requirements={sampleReport.requirements.filter((item) => item.kind !== "responsibility")}
            thresholds={sampleReport.thresholds}
            compact
          />
          <RulerKey thresholds={sampleReport.thresholds} />
          <figcaption>A sample report for an example role. Yours lists every requirement in the posting.</figcaption>
        </figure>
      </div>
    </section>
  );
}

/**
 * One separation plate: the pink drum (the posting's requirements), the blue
 * drum (the resume's lines), or both printed together. On the pink plate each
 * bar carries its requirement; on the combined sheet only a bar with no line
 * under it keeps its name, because that is the gap. Bars slide in and land
 * the first time the plate scrolls into view.
 */
function Plate({ pink, blue }) {
  const [ref, inView] = useInView();
  return (
    <div ref={ref} className={inView ? "plate is-in" : "plate"} aria-hidden="true">
      {sampleSheet.lines.map((line, row) => {
        const hit = sampleSheet.requirements.find((item) => item.on === row);
        const labelled = pink && hit && (!blue || hit.missing);
        const step = hit ? sampleSheet.requirements.indexOf(hit) : 0;
        return (
          <div className="plate__row" key={row}>
            {pink && hit && (
              <span
                className={hit.missing ? "plate__ink plate__ink--alone" : "plate__ink"}
                style={{ "--w": hit.width, "--i": step }}
              />
            )}
            {labelled && (
              <span
                className={hit.missing ? "plate__label plate__label--alone" : "plate__label"}
                style={{ "--w": hit.width, "--i": step }}
              >
                {hit.text}
              </span>
            )}
            {blue && line && <span className="plate__line">{line}</span>}
          </div>
        );
      })}
    </div>
  );
}

function Plates() {
  return (
    <section className="plates" id="how">
      <div className="container">
        <div className="section-head">
          <h2>Two documents, two inks.</h2>
          <p className="lead">The posting prints in pink, your resume in blue. Where they cross, the match prints purple.</p>
        </div>
        <ol className="plates__row">
          <li>
            <Plate pink />
            <h3>The posting</h3>
            <p>Gemini cuts it into single requirements, each one marked required, preferred or a duty.</p>
          </li>
          <li>
            <Plate blue />
            <h3>Your resume</h3>
            <p>Read from your PDF in memory and split into lines you can check before anything is scored.</p>
          </li>
          <li>
            <Plate pink blue />
            <h3>The report</h3>
            <p>Each requirement lands on its closest line. Pink left on blank paper is a gap.</p>
          </li>
        </ol>
      </div>
    </section>
  );
}

function Measure() {
  const rows = sampleReport.requirements.slice(0, 3).concat(sampleReport.requirements.at(-1));
  return (
    <section className="measure">
      <div className="container measure__grid">
        <div className="measure__text">
          <h2>Every line, measured.</h2>
          <p className="lead">
            Both sides become vectors. Cosine similarity finds each requirement&rsquo;s closest line, and the pink shows
            how far it reaches.
          </p>
          <RulerKey thresholds={sampleReport.thresholds} />
        </div>
        <div className="measure__body">
          <div className="measure__rows">
            {rows.map((item) => (
              <div className="measure__row" key={item.text}>
                <p>{item.text}</p>
                <span className="num">{item.similarity.toFixed(2)}</span>
                <Ruler value={item.similarity} thresholds={sampleReport.thresholds} />
              </div>
            ))}
          </div>
          <dl className="notes measure__gaps">
            {sampleGaps.map((gap) => (
              <div key={gap.point}>
                <dt>
                  {gap.point}
                  <span className={`severity severity--${gap.severity}`}>{SEVERITY_LABEL[gap.severity]}</span>
                </dt>
                <dd>{gap.fix}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

const KEPT = [
  ["Your PDF", "Never stored. Read in memory, then dropped."],
  ["Your resume text", "Not stored. Only the short lines quoted as evidence stay with a report."],
  ["The job posting", "Stored with its report, so you can reread what was scored."],
  ["Reports", "Kept until you delete them or your account."],
  ["Your password", "Stored only as a bcrypt hash."],
];

function Kept() {
  return (
    <section className="kept">
      <div className="container">
        <div className="section-head">
          <h2>What JobVector keeps.</h2>
          <p className="lead">
            Analyses run on Google&rsquo;s free Gemini API tier, where Google may use inputs to improve its products.
          </p>
        </div>
        <table className="kept__table">
          <thead>
            <tr>
              <th scope="col">What</th>
              <th scope="col">What happens to it</th>
            </tr>
          </thead>
          <tbody>
            {KEPT.map(([what, how]) => (
              <tr key={what}>
                <th scope="row">{what}</th>
                <td>{how}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const QUESTIONS = [
  [
    "What does the fit score mean?",
    "Gemini grades the match on a fixed rubric. 85 and up means nearly every must-have is met, with proof.",
  ],
  [
    "And the evidence score?",
    "A separate, mechanical figure: the weighted share of requirements with a close line in your resume.",
  ],
  ["How many can I run?", "Ten analyses an hour per account, so the free AI quota stays shared fairly."],
];

function Questions() {
  return (
    <section className="questions">
      <div className="container questions__grid">
        <h2>Fair questions.</h2>
        <dl className="questions__rows">
          {QUESTIONS.map(([question, answer]) => (
            <div key={question}>
              <dt>{question}</dt>
              <dd>{answer}</dd>
            </div>
          ))}
          <div>
            <dt>Can I read the code?</dt>
            <dd>
              Yes. The client, the server and the scoring are{" "}
              <a href={REPO_URL} rel="noreferrer">
                on GitHub
              </a>
              .
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

function Close() {
  const { user } = useSession();
  return (
    <section className="close grained">
      <div className="container close__inner">
        <h2>Bring a PDF and a posting.</h2>
        <Link to={user ? "/reports/new" : "/register"} className="btn">
          Analyse your resume
        </Link>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <Wordmark large />
        <nav className="footer__links" aria-label="Footer">
          <Link to="/login">Sign in</Link>
          <Link to="/register">Create account</Link>
          <a href={REPO_URL} rel="noreferrer">
            Source on GitHub
          </a>
        </nav>
        <p className="footer__legal">An open-source project by ivruhs. Not affiliated with Google.</p>
      </div>
    </footer>
  );
}

export default function Landing() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar />
      <main id="main">
        <Hero />
        <Plates />
        <Measure />
        <Kept />
        <Questions />
        <Close />
      </main>
      <Footer />
    </>
  );
}
