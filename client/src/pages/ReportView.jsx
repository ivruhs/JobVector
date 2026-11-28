import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { errorMessage, useDeleteReportMutation, useReportQuery } from "../api/api";
import { ConfirmButton } from "../components/ConfirmButton";
import { EvidenceMap, RulerKey } from "../components/EvidenceMap";
import { ScoreSummary } from "../components/ScoreSummary";
import { ErrorPanel, SkeletonRows } from "../components/States";
import { formatDateTime, SEVERITY_LABEL } from "../lib/format";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const FILTERS = [
  ["all", "All"],
  ["missing", "Not found"],
  ["partial", "Partly shown"],
  ["strong", "Shown"],
];

function Filter({ requirements }) {
  const [params, setParams] = useSearchParams();
  const current = FILTERS.some(([key]) => key === params.get("show")) ? params.get("show") : "all";
  const count = (key) => (key === "all" ? requirements.length : requirements.filter((item) => item.match === key).length);

  return (
    <div className="seg" role="group" aria-label="Show requirements">
      {FILTERS.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={current === key}
          onClick={() => setParams(key === "all" ? {} : { show: key }, { replace: true })}
        >
          {label} <span className="num">{count(key)}</span>
        </button>
      ))}
    </div>
  );
}

export default function ReportView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { data: report, error, isLoading, isError, refetch } = useReportQuery(id);
  const [deleteReport, deleteState] = useDeleteReportMutation();
  useDocumentTitle(report ? report.role.title : "Report");

  if (isLoading) {
    return (
      <div className="screen">
        <SkeletonRows rows={6} label="Loading the report" />
      </div>
    );
  }

  if (isError) {
    const missing = error?.status === 404;
    return (
      <div className="screen">
        <ErrorPanel title={missing ? "No such report" : "The report didn’t load"} onRetry={missing ? undefined : refetch}>
          {missing ? "It may have been deleted. " : errorMessage(error)}
          {missing && <Link to="/reports">See your reports</Link>}
        </ErrorPanel>
      </div>
    );
  }

  const show = params.get("show");
  const visible = FILTERS.some(([key]) => key === show && key !== "all")
    ? report.requirements.filter((item) => item.match === show)
    : report.requirements;

  async function onDelete() {
    try {
      await deleteReport(report.id).unwrap();
      navigate("/reports", { replace: true });
    } catch {
      // Rendered below.
    }
  }

  return (
    <article className="report">
      <header className="report__head">
        <Link to="/reports" className="report__back">
          All reports
        </Link>
        <h1>{report.role.title}</h1>
        <dl className="report__facts">
          {report.role.company && (
            <div>
              <dt>Company</dt>
              <dd>{report.role.company}</dd>
            </div>
          )}
          {report.role.seniority && (
            <div>
              <dt>Level</dt>
              <dd>{report.role.seniority}</dd>
            </div>
          )}
          {report.resumeName && (
            <div>
              <dt>Resume</dt>
              <dd>{report.resumeName}</dd>
            </div>
          )}
          <div>
            <dt>Run on</dt>
            <dd>
              <time dateTime={report.createdAt}>{formatDateTime(report.createdAt)}</time>
            </dd>
          </div>
        </dl>
        <div className="report__actions">
          <Link to="/reports/new" className="btn">
            Try another posting
          </Link>
          <button type="button" className="btn btn--quiet" onClick={() => window.print()}>
            Print or save as PDF
          </button>
          <ConfirmButton
            label="Delete report"
            confirmLabel="Delete for good"
            busy={deleteState.isLoading}
            busyLabel="Deleting"
            onConfirm={onDelete}
          />
        </div>
        {deleteState.isError && <p className="field__help field__help--error">{errorMessage(deleteState.error)}</p>}
      </header>

      <section className="report__summary" aria-label="Summary">
        <ScoreSummary report={report} />
        <p className="report__verdict">{report.verdict}</p>
      </section>

      <section className="report__map" aria-labelledby="map-head">
        <div className="report__map-head">
          <h2 id="map-head">Requirement by requirement</h2>
          <Filter requirements={report.requirements} />
        </div>
        <RulerKey thresholds={report.thresholds ?? undefined} />
        {visible.length ? (
          <EvidenceMap requirements={visible} thresholds={report.thresholds ?? undefined} />
        ) : (
          <p className="report__none">No requirements in this group.</p>
        )}
      </section>

      <div className="report__pair">
        <section aria-labelledby="gaps-head">
          <h2 id="gaps-head">What&rsquo;s missing</h2>
          {report.gaps.length ? (
            <dl className="notes">
              {report.gaps.map((gap) => (
                <div key={gap.point}>
                  <dt>
                    {gap.point}
                    <span className={`severity severity--${gap.severity}`}>{SEVERITY_LABEL[gap.severity]}</span>
                  </dt>
                  <dd>{gap.fix}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="report__none">No gaps worth naming.</p>
          )}
        </section>
        <section aria-labelledby="strengths-head">
          <h2 id="strengths-head">What already lands</h2>
          {report.strengths.length ? (
            <dl className="notes">
              {report.strengths.map((item) => (
                <div key={item.point}>
                  <dt>{item.point}</dt>
                  <dd>{item.proof}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="report__none">Nothing in the resume clearly matches this posting.</p>
          )}
        </section>
      </div>

      <div className="report__pair">
        {report.resumeEdits.length > 0 && (
          <section aria-labelledby="edits-head">
            <h2 id="edits-head">Edits worth making</h2>
            <ol className="numbered">
              {report.resumeEdits.map((edit) => (
                <li key={edit}>{edit}</li>
              ))}
            </ol>
          </section>
        )}
        {report.interviewQuestions.length > 0 && (
          <section aria-labelledby="questions-head">
            <h2 id="questions-head">Questions to prepare for</h2>
            <ol className="numbered">
              {report.interviewQuestions.map((question) => (
                <li key={question}>{question}</li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <details className="report__posting">
        <summary>The posting as it was scored</summary>
        <pre>{report.jobDescription}</pre>
      </details>

      <p className="report__colophon">
        Read by {report.models?.analysis ?? "Gemini"}, measured with {report.models?.embedding ?? "Gemini embeddings"}
        {report.durationMs ? `, in ${(report.durationMs / 1000).toFixed(1)} seconds` : ""}. The fit score is the
        model&rsquo;s judgement; the evidence score is computed from the similarities above.
      </p>
    </article>
  );
}
