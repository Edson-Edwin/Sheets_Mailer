"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  FileSpreadsheet,
  HelpCircle,
  LockKeyhole,
  Mail,
  Save,
} from "lucide-react";
import { SourcePanel, FilterPanel } from "@/components/source-panel";
import { DataPreview } from "@/components/data-preview";
import { Composer } from "@/components/composer";
import { LivePreview } from "@/components/live-preview";
import { ReviewPanel } from "@/components/review-panel";
import { ExportPanel } from "@/components/export-panel";
import { useSpreadsheet } from "@/hooks/use-spreadsheet";
import { blankDraft, DRAFT_KEY, readDraft } from "@/lib/draft";
import { engine } from "@/lib/mail-engine.mjs";
import type { Draft, Plan } from "@/lib/types";

const steps = [
  {
    name: "Add contacts",
    title: "Start with your spreadsheet.",
    description:
      "Add your contact list. We’ll help you turn each row into a personal email.",
  },
  {
    name: "Write email",
    title: "Make it feel personal.",
    description:
      "Choose your email column, write your message, and watch the preview take shape.",
  },
  {
    name: "Review",
    title: "A quick check before you continue.",
    description:
      "Look over the recipients and messages. You can go back and edit anything.",
  },
  {
    name: "Set up sending",
    title: "You’re ready for the final step.",
    description:
      "Follow the guide to send from your Google account. Preparing the script does not send emails.",
  },
];
export default function Home() {
  const source = useSpreadsheet();
  const [draft, setDraft] = useState<Draft>(blankDraft);
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [savedRevision, setSavedRevision] = useState(-1);
  const [activeStep, setActiveStep] = useState(0);
  const [demo, setDemo] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState<Draft | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const options = useRef<HTMLDetailsElement>(null);
  const deferred = useDeferredValue(draft);
  const pending = deferred !== draft;
  const result = useMemo(() => {
    if (!source.sheet) return { plan: null, error: "", rows: [] };
    try {
      engine.validateConditions(deferred.conditions, source.sheet.headers);
      const rows = source.sheet.rows.filter((row) =>
        engine.matches(row.values, deferred.conditions),
      );
      try {
        return {
          plan: engine.plan(source.sheet, deferred) as Plan,
          error: "",
          rows,
        };
      } catch (error) {
        return {
          plan: null,
          error:
            error instanceof Error
              ? error.message
              : "Unable to prepare messages.",
          rows,
        };
      }
    } catch (error) {
      return {
        plan: null,
        error: error instanceof Error ? error.message : "Invalid filters.",
        rows: [],
      };
    }
  }, [source.sheet, deferred]);
  const canWrite = !!source.sheet && result.rows.length > 0 && !pending;
  const completeFields =
    !!draft.to.trim() && !!draft.subject.trim() && !!draft.body.trim();
  const canReview = canWrite && completeFields;
  const canExport =
    canReview && !!result.plan?.emails.length && !result.plan.errors.length;
  const accessibleSteps = [true, canWrite, canReview, canExport];
  function go(step: number) {
    if (!accessibleSteps[step]) return;
    setActiveStep(step);
    setNotice("");
    if (step > 0) setRestoredDraft(null);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start" });
    });
  }
  function change(next: Draft) {
    setDraft({ ...next, campaignId: next.campaignId || crypto.randomUUID() });
    setRevision((value) => value + 1);
  }
  function upload(file: File) {
    change({
      ...(demo ? blankDraft() : draft),
      conditions: restoredDraft?.conditions || [],
      sheetName: restoredDraft?.sheetName || "",
    });
    setNotice(
      restoredDraft
        ? "Your saved message is ready. We’ll look for its worksheet in this file."
        : "",
    );
    setDemo(false);
    setActiveStep(0);
    void source.upload(file, restoredDraft?.sheetName);
  }
  function sample() {
    const csv =
      "Name,Email,Project,Status\nMaya,maya@example.com,Website launch,Ready\nAlex,alex@example.com,Spring newsletter,Ready\nSam,sam@example.com,Customer check-in,Later\n";
    change({
      ...blankDraft(),
      to: "{{Email}}",
      subject: "A quick update on {{Project}}",
      body: "Hi {{Name}},\n\nI wanted to share an update on {{Project}}. Let me know if you have any questions.\n\nThank you!",
    });
    setRestoredDraft(null);
    setDemo(true);
    setNotice(
      "You’re trying sample data. Explore all four steps; sending setup is disabled until you add your own file.",
    );
    void source.upload(
      new File([csv], "sample-contacts.csv", { type: "text/csv" }),
    );
  }
  function select(name: string) {
    change({
      ...draft,
      conditions:
        restoredDraft?.sheetName === name ? restoredDraft.conditions : [],
      sheetName: name,
    });
    source.select(name);
    setNotice(
      "Worksheet changed. Check the included contacts and personal details in your message.",
    );
  }
  function reset() {
    if (
      (source.sheet || draft.body || draft.to) &&
      !window.confirm(
        "Start over? This clears your current file and message. A draft saved on this device will remain available.",
      )
    )
      return;
    source.reset();
    setDraft(blankDraft());
    setRestoredDraft(null);
    setDemo(false);
    setActiveStep(0);
    setRevision((value) => value + 1);
    setNotice(
      "Ready for a fresh start. Your saved draft has not been deleted.",
    );
    if (options.current) options.current.open = false;
  }
  function save() {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ ...draft, sheetName: source.sheetName }),
      );
      setSavedRevision(revision);
      setNotice(
        "Draft saved on this device. Next time, choose “Resume saved draft” and add your spreadsheet again.",
      );
    } catch {
      setNotice(
        "We couldn’t save in this browser. Keep this tab open so you don’t lose your work.",
      );
    }
  }
  function restore() {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (!saved) {
        setNotice(
          "No saved draft yet. Add your file and use “Save draft” to keep your message for later.",
        );
        return;
      }
      const next = readDraft(saved);
      if (
        draft.body &&
        !window.confirm(
          "Replace your current message and filters with the saved draft?",
        )
      )
        return;
      if (source.sheet && source.sheetName === next.sheetName) {
        engine.validateConditions(next.conditions, source.sheet.headers);
        setRestoredDraft(null);
      } else {
        source.reset();
        setRestoredDraft(next);
      }
      change(next);
      setDemo(false);
      setActiveStep(0);
      setSavedRevision(revision + 1);
      setNotice(
        `Draft restored. ${source.sheet && source.sheetName === next.sheetName ? "Check your contacts, then continue." : `Add your spreadsheet again. We’ll select the “${next.sheetName}” worksheet for you.`}`,
      );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not restore the draft.",
      );
    }
    if (options.current) options.current.open = false;
  }
  function forget() {
    if (
      !window.confirm(
        "Delete the draft saved on this device? Your current workspace will stay open.",
      )
    )
      return;
    try {
      localStorage.removeItem(DRAFT_KEY);
      setSavedRevision(-1);
      setNotice("Saved draft deleted. Your current workspace is unchanged.");
    } catch {
      setNotice("Browser storage is unavailable.");
    }
    if (options.current) options.current.open = false;
  }
  const blockedReason =
    activeStep === 0
      ? source.busy
        ? "Reading your file…"
        : !source.sheet
          ? "Add a spreadsheet or try the sample to continue."
          : !source.sheet.rows.length
            ? "This worksheet has headers but no contacts. Choose another worksheet."
            : !result.rows.length
              ? "No contacts match. Adjust or remove your filters to continue."
              : ""
      : activeStep === 1
        ? !completeFields
          ? "Choose an email column, add a subject, and write your message to continue."
          : ""
        : !canExport
          ? "Resolve the issues above before setting up sending."
          : "";
  return (
    <>
      <a className="skip-link" href="#workspace">
        Skip to workspace
      </a>
      <header className="page-header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-icon">
              <Mail size={23} aria-hidden="true" />
            </span>
            <span>
              AutoSheets <strong>Mailer</strong>
            </span>
          </div>
          <div className="header-actions">
            <span className="privacy-badge">
              <LockKeyhole size={14} aria-hidden="true" />
              Files stay on your device
            </span>
            <details className="help-menu">
              <summary>
                <HelpCircle size={17} aria-hidden="true" />
                How it works
              </summary>
              <div className="help-popover">
                <h2>Your first email campaign</h2>
                <p>1. Add a spreadsheet with names and email addresses.</p>
                <p>
                  2. Write one message and personalize it with your columns.
                </p>
                <p>
                  3. Review the emails, then follow the Google Sheets setup
                  guide.
                </p>
                <p className="muted small">
                  You’ll need a Google account for sending. This website never
                  sends emails or asks for your password.
                </p>
              </div>
            </details>
          </div>
        </div>
      </header>
      <main id="workspace">
        <div className="workspace-top">
          <div>
            <span className="eyebrow">YOUR EMAIL WORKSPACE</span>
            <p className="workspace-subtitle">
              A personal email for every person on your list.
            </p>
          </div>
          <div className="draft-tools">
            {source.sheet && !demo && (
              <>
                <span className="save-state">
                  {savedRevision === revision
                    ? "Saved on this device"
                    : savedRevision >= 0
                      ? "Unsaved changes"
                      : "Not saved yet"}
                </span>
                <button className="button secondary" onClick={save}>
                  <Save size={15} aria-hidden="true" />
                  Save draft
                </button>
              </>
            )}
            <details className="draft-menu" ref={options}>
              <summary>
                Draft options <ChevronDown size={14} aria-hidden="true" />
              </summary>
              <div className="draft-popover">
                <button onClick={restore}>Resume saved draft</button>
                <button onClick={reset}>Start over</button>
                <button className="danger" onClick={forget}>
                  Delete saved draft
                </button>
                <p className="small muted">
                  Drafts keep your message and filters on this device. You’ll
                  add your spreadsheet again when you return.
                </p>
              </div>
            </details>
          </div>
        </div>
        <nav className="stepper" aria-label="Campaign steps">
          <ol>
            {steps.map((step, index) => (
              <li key={step.name}>
                <button
                  disabled={!accessibleSteps[index]}
                  aria-current={activeStep === index ? "step" : undefined}
                  onClick={() => go(index)}
                >
                  <span
                    className={`step-number ${index < activeStep ? "completed" : ""}`}
                  >
                    {index < activeStep ? (
                      <Check size={17} aria-hidden="true" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span>
                    <strong>{step.name}</strong>
                    <small>
                      {index === activeStep
                        ? "You are here"
                        : index < activeStep
                          ? "Revisit this step"
                          : "Coming up"}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <div className="stage-heading">
          <span className="eyebrow">STEP {activeStep + 1} OF 4</span>
          <h1 ref={heading} tabIndex={-1}>
            {steps[activeStep].title}
          </h1>
          <p>{steps[activeStep].description}</p>
        </div>
        {demo && (
          <div className="demo-banner">
            <span>
              <strong>Practice mode</strong> · These are sample contacts.
              Nothing can be sent.
            </span>
            <button className="text-button" onClick={() => go(0)}>
              Add your own file
            </button>
          </div>
        )}
        {notice && (
          <div className="notice notice-dismissible" role="status">
            <span>{notice}</span>
            <button
              className="text-button"
              aria-label="Dismiss message"
              onClick={() => setNotice("")}
            >
              Dismiss
            </button>
          </div>
        )}
        <div hidden={activeStep !== 0} className="stage-grid">
          <div className="column">
            <SourcePanel
              fileName={source.fileName}
              sheetName={source.sheetName}
              sheetNames={source.sheetNames}
              busy={source.busy}
              error={source.error}
              rowCount={source.sheet?.rows.length}
              onUpload={upload}
              onSelect={select}
              onCancel={source.reset}
              onDemo={sample}
            />
            {source.sheet && (
              <>
                <div className="audience-summary">
                  <span className="check-circle filled">
                    <Check size={13} aria-hidden="true" />
                  </span>
                  <span>
                    <strong>
                      {result.rows.length.toLocaleString()} of{" "}
                      {source.sheet.rows.length.toLocaleString()} contacts
                      included
                    </strong>
                    <small>
                      {draft.conditions.length
                        ? "Your filters are applied below."
                        : "Everyone is included. Filtering is optional."}
                    </small>
                  </span>
                </div>
                <FilterPanel
                  sheet={source.sheet}
                  conditions={draft.conditions}
                  onChange={(conditions) => change({ ...draft, conditions })}
                />
                {result.error.startsWith("Filter") && (
                  <p className="notice error" role="alert">
                    {result.error}
                  </p>
                )}
                <DataPreview
                  key={`${source.fileName}:${source.sheetName}`}
                  headers={source.sheet.headers}
                  rows={result.rows}
                />
              </>
            )}
          </div>
          <aside className="getting-ready">
            <span className="aside-icon">
              <FileSpreadsheet size={23} aria-hidden="true" />
            </span>
            <h2>A simple spreadsheet is all you need</h2>
            <p>
              Use the first row for column names. Add one person per row below
              it.
            </p>
            <div className="example-table">
              <table>
                <caption className="sr-only">
                  Example contact spreadsheet
                </caption>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Project</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Maya</td>
                    <td>maya@example.com</td>
                    <td>Website</td>
                  </tr>
                  <tr>
                    <td>Alex</td>
                    <td>alex@example.com</td>
                    <td>Newsletter</td>
                  </tr>
                  <tr>
                    <td>Sam</td>
                    <td>sam@example.com</td>
                    <td>Check-in</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <a className="download-link" href="/sample-contacts.csv" download>
              Download an example spreadsheet{" "}
              <ArrowRight size={15} aria-hidden="true" />
            </a>
            <div className="gentle-tip">
              <strong>New to this? You’re in the right place.</strong>
              <p>
                You don’t need to know any code. We’ll explain the final Google
                setup when you get there.
              </p>
            </div>
            <details className="plain-details">
              <summary>File requirements</summary>
              <p className="small muted">
                Use unique, nonempty column names. Maximum 10 MB, 50,000 data
                rows, 200 columns, and 1 million cells per worksheet.
              </p>
            </details>
          </aside>
        </div>
        {source.sheet && (
          <>
            <div hidden={activeStep !== 1} className="stage-grid writing-grid">
              <Composer
                draft={draft}
                headers={source.sheet.headers}
                onChange={change}
              />
              <LivePreview
                plan={result.plan}
                draft={draft}
                error={result.error}
                pending={pending}
              />
            </div>
            <div hidden={activeStep !== 2} className="review-stage">
              <ReviewPanel
                plan={result.plan}
                error={result.error}
                pending={pending}
              />
              <aside className="review-checklist">
                <h2>Before you continue</h2>
                <ul className="checklist">
                  <li>
                    <Check size={17} aria-hidden="true" />
                    The right people are included.
                  </li>
                  <li>
                    <Check size={17} aria-hidden="true" />
                    Names and other personal details look correct.
                  </li>
                  <li>
                    <Check size={17} aria-hidden="true" />
                    The subject and message are ready to send.
                  </li>
                </ul>
                <button className="button secondary" onClick={() => go(1)}>
                  Edit my email
                </button>
                <p className="small muted">
                  Need different recipients? Go back to Add contacts to change
                  your filters.
                </p>
              </aside>
            </div>
            <div hidden={activeStep !== 3}>
              <ExportPanel
                revision={revision}
                draft={draft}
                sheet={source.sheet}
                sheetName={source.sheetName}
                plan={result.plan}
                pending={pending}
                onChange={change}
                demo={demo}
                onUseOwnFile={() => go(0)}
              />
            </div>
          </>
        )}
        <div className="journey-actions">
          <div>
            {activeStep > 0 ? (
              <button
                className="button secondary"
                onClick={() => go(activeStep - 1)}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Back
              </button>
            ) : (
              <span className="small muted">
                <LockKeyhole size={14} aria-hidden="true" />
                No emails are sent during these steps.
              </span>
            )}
          </div>
          <div className="next-action">
            {activeStep < 3 && (
              <>
                <p id="next-help" className="small muted" role="status">
                  {pending
                    ? "Updating your emails…"
                    : blockedReason ||
                      (activeStep === 0
                        ? "Next: choose an email column and write your message."
                        : activeStep === 1
                          ? "Next: inspect your personalized emails."
                          : "Next: follow the Google Sheets setup guide.")}
                </p>
                <button
                  className="button primary"
                  disabled={!accessibleSteps[activeStep + 1]}
                  aria-describedby="next-help"
                  onClick={() => go(activeStep + 1)}
                >
                  {
                    [
                      "Continue to writing",
                      "Review my emails",
                      "Continue to sending setup",
                    ][activeStep]
                  }
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </>
            )}
            {activeStep === 3 && (
              <p className="small muted">
                Your message stays here if you go back. Edits require a new
                review.
              </p>
            )}
          </div>
        </div>
        <footer>
          <LockKeyhole size={13} aria-hidden="true" />
          Your contacts stay in your browser. Sending happens in your own Google
          account.
        </footer>
      </main>
    </>
  );
}
