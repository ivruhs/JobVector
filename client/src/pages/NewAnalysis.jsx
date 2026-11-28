import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { errorMessage, fieldErrors, useCreateReportMutation, useParseResumeMutation } from "../api/api";
import { AnalysisProgress } from "../components/AnalysisProgress";
import { FormMessage } from "../components/Field";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { clearLastResume, loadLastResume, saveLastResume } from "../lib/lastResume";

const MAX_BYTES = 5 * 1024 * 1024;
const RESUME_LIMIT = 20000;
const RESUME_MIN = 200;
const JD_LIMIT = 15000;
const JD_MIN = 150;

function Count({ value, limit, min }) {
  const over = value > limit;
  const under = value > 0 && value < min;
  return (
    <span className={over ? "count count--over" : "count"}>
      <span className="num">{value.toLocaleString()}</span> of {limit.toLocaleString()} characters
      {under ? `, at least ${min} needed` : ""}
    </span>
  );
}

const hasFiles = (event) => Array.from(event.dataTransfer?.types ?? []).includes("Files");

/**
 * Lets a PDF be dropped anywhere on the page, not only on the box, and stops
 * the browser from opening the file itself when a drop misses. Returns
 * whether a file is being dragged over the window.
 */
function usePageDrop(onFile, enabled) {
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const handler = useRef(onFile);
  useEffect(() => {
    handler.current = onFile;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const enter = (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth.current += 1;
      setDragging(true);
    };
    const over = (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    };
    const leave = (event) => {
      if (!hasFiles(event)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    };
    const drop = (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth.current = 0;
      setDragging(false);
      handler.current(event.dataTransfer.files?.[0]);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      depth.current = 0;
      setDragging(false);
    };
  }, [enabled]);

  return dragging;
}

function ResumeStep({ resume, setResume, accept, parsing, problem, dragging, disabled, reused }) {
  const textId = useId();

  if (resume) {
    return (
      <div className="step__body">
        <div className="filecard">
          <p>
            <span className="filecard__name">{resume.fileName}</span>
            <span className="filecard__meta">
              {reused
                ? "From your last analysis in this tab. Drop another PDF to replace it."
                : `${resume.pages === 1 ? "1 page" : `${resume.pages} pages`}, text extracted. Drop another PDF to replace it.`}
            </span>
          </p>
          <button type="button" className="linkish" onClick={() => setResume(null)} disabled={disabled}>
            Use a different file
          </button>
        </div>
        <div className="field">
          <div className="field__top">
            <label htmlFor={textId}>Extracted text. Fix anything the PDF garbled.</label>
            <Count value={resume.text.length} limit={RESUME_LIMIT} min={RESUME_MIN} />
          </div>
          <textarea
            id={textId}
            className="field__control field__control--tall"
            value={resume.text}
            onChange={(event) => setResume({ ...resume, text: event.target.value })}
            spellCheck="false"
            disabled={disabled}
          />
        </div>
        <p className="field__help field__help--error" role={problem ? "alert" : undefined}>
          {problem}
        </p>
      </div>
    );
  }

  return (
    <div className="step__body">
      <label className={`drop${dragging ? " drop--active" : ""}${parsing ? " drop--busy" : ""}`}>
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="drop__input"
          disabled={parsing || disabled}
          onChange={(event) => {
            accept(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <span className="drop__title">
          {parsing ? (
            "Reading your PDF"
          ) : dragging ? (
            "Let go to use this resume"
          ) : (
            <>
              Drop your resume here, or <span className="drop__link">choose a file</span>
            </>
          )}
        </span>
        <span className="drop__hint">PDF, up to 5 MB and 6 pages. Scanned images won&rsquo;t work.</span>
      </label>
      <p className="field__help field__help--error" role={problem ? "alert" : undefined}>
        {problem}
      </p>
    </div>
  );
}

export default function NewAnalysis() {
  useDocumentTitle("New analysis");
  const navigate = useNavigate();
  const jdId = useId();
  const progressRef = useRef(null);
  const [resume, setResumeState] = useState(() => loadLastResume());
  const [reused, setReused] = useState(() => Boolean(loadLastResume()));
  const setResume = (next) => {
    setResumeState(next);
    setReused(false);
    if (!next) clearLastResume();
  };
  const [jobDescription, setJobDescription] = useState("");
  const [formError, setFormError] = useState("");
  const [fileError, setFileError] = useState("");
  const [finished, setFinished] = useState(false);
  const [parse, parseState] = useParseResumeMutation();
  const [createReport, { isLoading, error }] = useCreateReportMutation();
  const running = isLoading || finished;
  const serverFields = fieldErrors(error);

  async function accept(file) {
    setFileError("");
    parseState.reset();
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setFileError("That isn’t a PDF. Export your resume as a PDF and try again.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setFileError("That file is over 5 MB. Try exporting it without embedded images.");
      return;
    }
    try {
      const result = await parse(file).unwrap();
      setResume({ text: result.text, fileName: result.fileName, pages: result.pages });
    } catch {
      // Shown from the mutation’s error.
    }
  }

  const dragging = usePageDrop(accept, !running && !parseState.isLoading);
  const fileProblem = fileError || (parseState.error ? errorMessage(parseState.error, "That PDF couldn’t be read.") : "");

  // Warn before leaving with work on the page.
  const dirty = Boolean(resume || jobDescription.trim());
  useEffect(() => {
    if (!dirty || finished) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, finished]);

  // Bring the progress panel into view as the analysis starts.
  useEffect(() => {
    if (isLoading) progressRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [isLoading]);

  async function onSubmit(event) {
    event.preventDefault();
    setFormError("");
    if (!resume) return setFormError("Add your resume first: drop the PDF anywhere on this page, or choose it.");
    if (resume.text.trim().length < RESUME_MIN) return setFormError("The resume text is too short to analyse.");
    if (resume.text.length > RESUME_LIMIT) return setFormError("The resume text is over the limit. Trim it first.");
    if (jobDescription.trim().length < JD_MIN) return setFormError("Paste the full job posting. That’s too short to analyse.");
    if (jobDescription.length > JD_LIMIT) return setFormError("The posting is over the limit. Trim the boilerplate.");

    try {
      saveLastResume(resume);
      const report = await createReport({
        resumeText: resume.text,
        jobDescription,
        resumeName: resume.fileName,
      }).unwrap();
      // Let the bar reach 100% before the report opens.
      setFinished(true);
      setTimeout(() => navigate(`/reports/${report.id}`, { replace: true }), 600);
    } catch {
      // Rendered below.
    }
  }

  const requestError = error && !Object.keys(serverFields).length ? errorMessage(error) : Object.values(serverFields)[0];

  return (
    <form className="screen" onSubmit={onSubmit} noValidate aria-busy={running || undefined}>
      {dragging && (
        <div className="dropveil" aria-hidden="true">
          <p>Drop to use this resume</p>
        </div>
      )}

      <div className="screen__head">
        <h1>New analysis</h1>
        <p className="screen__meta">One resume against one posting. The report is saved to your account.</p>
      </div>

      <ol className="steps">
        <li className="step">
          <h2 className="step__title">Your resume</h2>
          <ResumeStep
            resume={resume}
            setResume={setResume}
            accept={accept}
            parsing={parseState.isLoading}
            problem={fileProblem}
            dragging={dragging}
            disabled={running}
            reused={reused}
          />
        </li>
        <li className="step">
          <h2 className="step__title">The job posting</h2>
          <div className="step__body">
            <div className="field">
              <div className="field__top">
                <label htmlFor={jdId}>Paste the whole posting, including requirements and duties.</label>
                <Count value={jobDescription.length} limit={JD_LIMIT} min={JD_MIN} />
              </div>
              <textarea
                id={jdId}
                name="jobDescription"
                className="field__control field__control--tall"
                value={jobDescription}
                onChange={(event) => setJobDescription(event.target.value)}
                disabled={running}
              />
            </div>
          </div>
        </li>
      </ol>

      <div ref={progressRef}>
        {running ? (
          <AnalysisProgress done={finished} />
        ) : (
          <div className="runbar">
            <button type="submit" className="btn">
              Run the analysis
            </button>
            <p className="runbar__status">Usually takes under 10 seconds. Analyses are capped per hour so the free AI quota is shared fairly.</p>
          </div>
        )}
      </div>
      {(formError || requestError) && <FormMessage>{formError || requestError}</FormMessage>}
    </form>
  );
}
