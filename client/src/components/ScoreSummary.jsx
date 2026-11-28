import { plural } from "../lib/format";
import { Overprint } from "./Overprint";

/** The two scores and the coverage count, set as figures with their labels. */
export function ScoreSummary({ report }) {
  const { fitScore, fitBand, evidenceScore, coverage } = report;
  return (
    <dl className="scores">
      <div className="scores__lead">
        <dt>Fit score, out of 100</dt>
        <dd>
          <Overprint value={fitScore} />
          <span className="scores__band">{fitBand}</span>
        </dd>
      </div>
      <div>
        <dt>Evidence score</dt>
        <dd>
          <span className="scores__figure scores__figure--small num">{evidenceScore}</span>
          <span className="scores__note">How much of the posting your resume shows in writing</span>
        </dd>
      </div>
      <div>
        <dt>Requirements</dt>
        <dd className="scores__coverage">
          <span>{plural(coverage.strong, "shown", "shown")}</span>
          <span>{plural(coverage.partial, "partly shown", "partly shown")}</span>
          <span>{plural(coverage.missing, "not found", "not found")}</span>
        </dd>
      </div>
    </dl>
  );
}
