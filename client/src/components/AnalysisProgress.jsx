import { useEffect, useState } from "react";

/*
 * Progress for one analysis. The server answers in a single response, so the
 * bar follows the stages a typical run goes through (measured with
 * gemini-3.5-flash-lite: about 3 to 4s to read both documents, under 2s to
 * embed and match). It eases toward 95% and only reaches 100% when the report
 * actually arrives; a fallback model can take longer.
 */
const STAGES = [
  { at: 0, label: "Sending your resume and the posting" },
  { at: 0.8, label: "Gemini is reading both documents" },
  { at: 2.6, label: "Splitting the posting into single requirements" },
  { at: 4, label: "Measuring every resume line against each requirement" },
  { at: 5.5, label: "Writing your report" },
];
const TIME_CONSTANT = 3.5; // seconds; 5s lands near 72%, 10s near 90%

export function AnalysisProgress({ done = false }) {
  const [started] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (done) return undefined;
    const timer = setInterval(() => setElapsed((Date.now() - started) / 1000), 200);
    return () => clearInterval(timer);
  }, [done, started]);

  const percent = done ? 100 : Math.min(95, Math.round(95 * (1 - Math.exp(-elapsed / TIME_CONSTANT))));
  const current = done ? STAGES.length : STAGES.filter((stage) => elapsed >= stage.at).length - 1;
  const seconds = Math.floor(elapsed);
  const slow = !done && elapsed > 15;

  return (
    <section className="progress" aria-label="Analysis progress">
      <div className="progress__top">
        <p className="progress__figure num" aria-hidden="true">
          {percent}
          <span>%</span>
        </p>
        <div className="progress__status">
          <p className="progress__stage" aria-live="polite">
            {done ? "Done. Opening your report" : STAGES[current].label}
          </p>
          <p className="progress__time">
            {done
              ? "Saved to your reports."
              : slow
                ? `${seconds} seconds. The free AI tier is busy, so this one is taking longer.`
                : `${seconds} ${seconds === 1 ? "second" : "seconds"}. Usually under 10.`}
          </p>
        </div>
      </div>

      <div
        className="progress__track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}%, ${done ? "done" : STAGES[current].label.toLowerCase()}`}
      >
        <span className="progress__fill" style={{ "--p": percent / 100 }} />
      </div>

      <ol className="progress__stages">
        {STAGES.map((stage, index) => {
          const state = index < current || done ? "done" : index === current ? "now" : "next";
          return (
            <li key={stage.label} className={`progress__step progress__step--${state}`}>
              <span className="progress__dot" aria-hidden="true" />
              <span className="visually-hidden">{state === "done" ? "Done: " : state === "now" ? "Now: " : "Next: "}</span>
              {stage.label}
            </li>
          );
        })}
      </ol>
      <p className="progress__note">Stages are estimated from typical runs; the bar finishes when the report is ready.</p>
    </section>
  );
}
