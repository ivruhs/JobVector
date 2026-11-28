import { KIND_LABEL, MATCH_LABEL } from "../lib/format";
import { useInView } from "../lib/useInView";

// Defaults match the server's calibration (MATCH_STRONG / MATCH_PARTIAL).
const DEFAULT_THRESHOLDS = { strong: 0.68, partial: 0.655 };

/**
 * The ruler spans the band where verdicts change, a fixed distance either side
 * of the thresholds, so the two guides stand apart and a value's distance from
 * them is readable. Values outside the band pin to its ends.
 */
const BAND = 0.12;
function position(value, { strong, partial }) {
  const min = partial - BAND;
  const max = strong + BAND;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

function verdictFor(value, { strong, partial }) {
  if (value >= strong) return `at or past the ${strong} line, so it counts as shown`;
  if (value >= partial) return `between ${partial} and ${strong}, so it counts as partly shown`;
  return `below ${partial}, so it counts as not found`;
}

/**
 * One similarity on a blue track: the pink drum fills up to the value and
 * overprints the track; a short tick marks "partly shown", a tall tick
 * "shown", and a blue square sits at the value. The fill runs in from the
 * left the first time the ruler scrolls into view.
 */
export function Ruler({ value, thresholds = DEFAULT_THRESHOLDS }) {
  const [ref, inView] = useInView();
  const description = `Similarity ${value.toFixed(2)}: ${verdictFor(value, thresholds)}`;
  return (
    <span ref={ref} className={inView ? "ruler is-in" : "ruler"} role="img" aria-label={description} title={description}>
      <span className="ruler__guide ruler__guide--partial" style={{ "--at": position(thresholds.partial, thresholds) }} aria-hidden="true" />
      <span className="ruler__guide ruler__guide--strong" style={{ "--at": position(thresholds.strong, thresholds) }} aria-hidden="true" />
      <span className="ruler__fill" style={{ "--at": position(value, thresholds) }} aria-hidden="true" />
      <span className="ruler__mark" style={{ "--at": position(value, thresholds) }} aria-hidden="true" />
    </span>
  );
}

/** The key for the ruler's two ticks, set wherever rulers appear. */
export function RulerKey({ thresholds = DEFAULT_THRESHOLDS }) {
  return (
    <p className="ruler-key">
      <span className="ruler-key__item">
        <span className="ruler-key__tick ruler-key__tick--partial" aria-hidden="true" />
        Short tick: partly shown, {thresholds.partial}
      </span>
      <span className="ruler-key__item">
        <span className="ruler-key__tick ruler-key__tick--strong" aria-hidden="true" />
        Tall tick: shown, {thresholds.strong}
      </span>
      <span className="ruler-key__item">
        <span className="ruler-key__fill" aria-hidden="true" />
        Pink: closest resume line
      </span>
    </p>
  );
}

function MatchState({ match }) {
  return (
    <span className={`match match--${match}`}>
      <span className="match__glyph" aria-hidden="true" />
      {MATCH_LABEL[match]}
    </span>
  );
}

/** The report’s centrepiece: each requirement beside the resume line that proves it. */
export function EvidenceMap({ requirements, thresholds = DEFAULT_THRESHOLDS, caption, compact = false }) {
  return (
    <table className={compact ? "evidence evidence--compact" : "evidence"}>
      {caption && <caption className="evidence__caption">{caption}</caption>}
      <thead>
        <tr>
          <th scope="col">The posting asks for</th>
          <th scope="col">Closest line in your resume</th>
          <th scope="col" className="evidence__measure-head">
            Similarity
          </th>
          {!compact && <th scope="col">Verdict</th>}
        </tr>
      </thead>
      <tbody>
        {requirements.map((item, index) => (
          <tr key={`${index}-${item.text}`} className={`evidence__row evidence__row--${item.match}`}>
            <th scope="row" className="evidence__requirement">
              <span className="evidence__text">{item.text}</span>
              <span className="evidence__kind">{KIND_LABEL[item.kind]}</span>
            </th>
            <td className="evidence__proof">
              {item.evidence?.text ? (
                <>
                  <q>{item.evidence.text}</q>
                  <span className="evidence__section">{item.evidence.section}</span>
                </>
              ) : (
                <span className="evidence__none">Nothing in the resume comes close.</span>
              )}
            </td>
            <td className="evidence__measure">
              <span className="evidence__value num">{item.similarity.toFixed(2)}</span>
              <Ruler value={item.similarity} thresholds={thresholds} />
            </td>
            {!compact && (
              <td className="evidence__verdict">
                <MatchState match={item.match} />
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
