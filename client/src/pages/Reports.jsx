import { Link } from "react-router";
import { errorMessage, useReportsInfiniteQuery } from "../api/api";
import { EmptyPanel, ErrorPanel, SkeletonRows } from "../components/States";
import { formatDate } from "../lib/format";
import { useDocumentTitle } from "../lib/useDocumentTitle";

export default function Reports() {
  useDocumentTitle("Your reports");
  const { data, error, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useReportsInfiniteQuery();
  const reports = data?.pages.flatMap((page) => page.reports) ?? [];

  return (
    <div className="screen">
      <div className="screen__head">
        <h1>Your reports</h1>
        {reports.length > 0 && <p className="screen__meta">{reports.length === 1 ? "1 report" : `${reports.length} reports`}{hasNextPage ? " so far" : ""}</p>}
      </div>

      {isLoading && <SkeletonRows rows={5} label="Loading your reports" />}

      {isError && (
        <ErrorPanel title="Your reports didn’t load" onRetry={refetch}>
          {errorMessage(error)}
        </ErrorPanel>
      )}

      {!isLoading && !isError && reports.length === 0 && (
        <EmptyPanel title="No reports yet" action="Start your first analysis" to="/reports/new">
          A report compares one resume with one job posting. You&rsquo;ll need the resume as a PDF and the posting&rsquo;s text.
        </EmptyPanel>
      )}

      {reports.length > 0 && (
        <>
          <table className="ledger">
            <thead>
              <tr>
                <th scope="col">Role</th>
                <th scope="col" className="ledger__num">
                  Fit
                </th>
                <th scope="col" className="ledger__num">
                  Evidence
                </th>
                <th scope="col">Requirements shown</th>
                <th scope="col" className="ledger__date">
                  Run on
                </th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => {
                const total = report.coverage.strong + report.coverage.partial + report.coverage.missing;
                return (
                  <tr key={report.id}>
                    <th scope="row">
                      <Link to={`/reports/${report.id}`} className="ledger__role">
                        {report.role.title}
                      </Link>
                      <span className="ledger__sub">
                        {[report.role.company, report.resumeName].filter(Boolean).join(", ")}
                      </span>
                    </th>
                    <td className="ledger__num" data-label="Fit">
                      <span className="ledger__figure num">{report.fitScore}</span>
                      <span className="ledger__sub">{report.fitBand}</span>
                    </td>
                    <td className="ledger__num num" data-label="Evidence">
                      {report.evidenceScore}
                    </td>
                    <td data-label="Requirements shown">
                      <span className="num">
                        {report.coverage.strong} of {total}
                      </span>
                      <span className="ledger__sub">{report.coverage.partial} partly</span>
                    </td>
                    <td className="ledger__date" data-label="Run on">
                      <time dateTime={report.createdAt}>{formatDate(report.createdAt)}</time>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {hasNextPage && (
            <button
              type="button"
              className="btn btn--quiet ledger__more"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              aria-busy={isFetchingNextPage || undefined}
            >
              {isFetchingNextPage ? "Loading older reports" : "Show older reports"}
            </button>
          )}
        </>
      )}
    </div>
  );
}
