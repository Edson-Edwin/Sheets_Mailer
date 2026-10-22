"use client";
import { useRef, useState } from "react";
import { generateAppsScript } from "@/lib/apps-script.mjs";
import { engine } from "@/lib/mail-engine.mjs";
import { spreadsheetId } from "@/lib/draft";
import type { Draft, Plan, Sheet } from "@/lib/types";
export function ExportPanel({
  draft,
  sheet,
  sheetName,
  plan,
  pending,
  onChange,
  revision,
  demo,
  onUseOwnFile,
}: {
  demo: boolean;
  onUseOwnFile: () => void;
  revision: number;
  draft: Draft;
  sheet: Sheet;
  sheetName: string;
  plan: Plan | null;
  pending: boolean;
  onChange: (draft: Draft) => void;
}) {
  const [reviewedVersion, setReviewedVersion] = useState<number | null>(null);
  const reviewed = reviewedVersion === revision;
  const [artifact, setArtifact] = useState({ revision: -1, code: "" });
  const script = artifact.revision === revision ? artifact.code : "";
  const [feedback, setFeedback] = useState({ revision: -1, message: "" });
  const status = feedback.revision === revision ? feedback.message : "";
  function setStatus(message: string) {
    setFeedback({ revision, message });
  }
  const [busy, setBusy] = useState(false);
  const [urlTouched, setUrlTouched] = useState(false);
  const scriptRef = useRef<HTMLTextAreaElement>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const id = spreadsheetId(draft.spreadsheetId);
  const valid =
    !!id && !!plan?.emails.length && !plan.errors.length && !pending && !demo;
  async function prepare() {
    if (!valid || !plan) return;
    setBusy(true);
    setStatus("");
    try {
      const data = new TextEncoder().encode(engine.canonical(plan.emails));
      const digest = await crypto.subtle.digest("SHA-256", data);
      const expectedDigest = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      setArtifact({
        revision,
        code: generateAppsScript({
          ...draft,
          spreadsheetId: id,
          sheetName,
          headers: sheet.headers,
          expectedDigest,
        }),
      });
      setStatus("Script ready. Run dryRunEmails in Google first.");
    } catch {
      setStatus(
        "Could not prepare the script. Use HTTPS or localhost in a current browser.",
      );
    } finally {
      setBusy(false);
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([script], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "AutoSheets.gs";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(script);
      setStatus("Script copied.");
    } catch {
      if (detailsRef.current) detailsRef.current.open = true;
      scriptRef.current?.focus();
      scriptRef.current?.select();
      setStatus(
        "Clipboard unavailable. The script is selected; copy it manually or download it.",
      );
    }
  }
  if (demo)
    return (
      <section className="card demo-finish">
        <span className="success-mark">✓</span>
        <h2>You’ve learned the whole workflow.</h2>
        <p>
          Your sample emails are ready. To prepare a sending script, go back and
          add your own spreadsheet.
        </p>
        <button className="button primary" onClick={onUseOwnFile}>
          Add my own contacts
        </button>
        <p className="small muted">
          Sample contacts cannot be exported for sending.
        </p>
      </section>
    );
  const nextHint =
    !plan?.emails.length || plan.errors.length
      ? "Go back to Review and fix any issues first."
      : !id
        ? "Paste your Google Sheet link above to continue."
        : !reviewed
          ? "Confirm that you’ve checked your emails to continue."
          : "This prepares a script. It does not send any emails.";
  return (
    <section className="setup-layout" aria-labelledby="export-title">
      <div className="card export-card">
        <div className="section-heading">
          <div>
            <h2 id="export-title">Send with your Google account</h2>
            <p className="small muted">
              A short, one-time setup for this campaign. Keep this guide open as
              you go.
            </p>
          </div>
        </div>
        <section className="setup-step">
          <span className="setup-number">1</span>
          <div>
            <h3>Open your contacts in Google Sheets</h3>
            <p className="small muted">
              Use a Google Sheet with the same contacts you reviewed. Its
              worksheet tab must be named <strong>{sheetName}</strong>.
            </p>
            <details className="plain-details">
              <summary>I only have an Excel or CSV file</summary>
              <p className="small muted">
                Open Google Sheets, create a spreadsheet, and use{" "}
                <strong>File → Import → Upload</strong> to import your file.
                Check the worksheet name and the displayed values. Copy the
                spreadsheet’s address from your browser.
              </p>
            </details>
            <div className="field">
              <label htmlFor="spreadsheet-url">Google Sheet link</label>
              <input
                id="spreadsheet-url"
                value={draft.spreadsheetId}
                onBlur={() => setUrlTouched(true)}
                onChange={(event) => {
                  setUrlTouched(false);
                  onChange({ ...draft, spreadsheetId: event.target.value });
                }}
                placeholder="https://docs.google.com/spreadsheets/d/…"
                aria-describedby="destination-help"
                aria-invalid={urlTouched && !!draft.spreadsheetId && !id}
              />
              <p id="destination-help" className="small muted">
                Paste the full address from your browser. A spreadsheet ID works
                too.
              </p>
            </div>
            {urlTouched && draft.spreadsheetId && !id && (
              <p className="inline-error" role="alert">
                This doesn’t look like a Google Sheet link. Copy the full
                address from the sheet’s browser tab.
              </p>
            )}
            {id && (
              <a
                className="download-link"
                href={`https://docs.google.com/spreadsheets/d/${id}/edit`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open this Google Sheet ↗
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
          </div>
        </section>
        <section className="setup-step">
          <span className="setup-number">2</span>
          <div>
            <h3>Prepare your sending script</h3>
            <p className="small muted">
              We’ll create a small helper that sends your reviewed emails from
              Google. You don’t need to write or edit any code.
            </p>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={reviewed}
                onChange={(event) =>
                  setReviewedVersion(event.target.checked ? revision : null)
                }
              />
              I checked the recipients and messages in step 3.
            </label>
            <button
              className="button primary"
              disabled={!valid || !reviewed || busy}
              onClick={prepare}
              aria-describedby="prepare-help"
            >
              {busy ? "Preparing your script…" : "Prepare my sending script"}
            </button>
            <p id="prepare-help" className="small muted">
              {nextHint}
            </p>
            {status && (
              <p className="notice" role="status">
                {status}
              </p>
            )}
            {script && (
              <div className="script-ready">
                <strong>✓ Your script is ready</strong>
                <p className="small muted">
                  Copy it for the next step, or download a copy to keep.
                </p>
                <div className="inline-actions">
                  <button className="button primary" onClick={copy}>
                    Copy script
                  </button>
                  <button className="button secondary" onClick={download}>
                    Download script
                  </button>
                </div>
                <details ref={detailsRef} className="plain-details">
                  <summary>View script (advanced)</summary>
                  <textarea
                    ref={scriptRef}
                    className="script"
                    aria-label="Generated Google Apps Script"
                    readOnly
                    value={script}
                    spellCheck={false}
                  />
                </details>
              </div>
            )}
          </div>
        </section>
        {script ? (
          <>
            <section className="setup-step">
              <span className="setup-number">3</span>
              <div>
                <h3>Paste it into Google and run a check</h3>
                <ol className="instructions">
                  <li>
                    In your Google Sheet, open{" "}
                    <strong>Extensions → Apps Script</strong>.
                  </li>
                  <li>
                    Replace the starter code in the editor with your copied
                    script, then click <strong>Save</strong>.
                  </li>
                  <li>
                    Choose <code>dryRunEmails</code> in the function dropdown
                    and click <strong>Run</strong>. Google may ask you to
                    authorize access to send mail and read attachments.
                  </li>
                  <li>
                    Check the execution log. Continue only when it says the
                    messages are verified.
                  </li>
                </ol>
                <p className="callout">
                  <strong>This check sends nothing.</strong> It verifies your
                  contacts, message content, and attachments.
                </p>
              </div>
            </section>
            <section className="setup-step">
              <span className="setup-number">4</span>
              <div>
                <h3>Send when you’re ready</h3>
                <p>
                  In the same dropdown, choose <code>sendEmails</code> and click{" "}
                  <strong>Run</strong>. <strong>This sends real emails.</strong>
                </p>
                <p className="small muted">
                  Each run sends up to 50 messages. If it pauses, run the same
                  function again to continue. Already-sent recipients are
                  skipped.
                </p>
                <details className="plain-details">
                  <summary>If sending pauses or reports a problem</summary>
                  <p className="small muted">
                    If you’ve reached Google’s daily sending limit, wait until
                    it resets before resuming. Keep the{" "}
                    <code>_AutoSheets_SendLog</code> tab and use the same
                    script. For a PENDING entry, check your Sent folder before
                    resolving it; the script explains what to do. Do not delete
                    the log to retry.
                  </p>
                </details>
              </div>
            </section>
          </>
        ) : (
          <div className="up-next">
            <strong>Up next: copy, check, then send</strong>
            <p className="small muted">
              Once your script is ready, the next instructions will appear here.
            </p>
          </div>
        )}
      </div>
      <aside className="sending-aside">
        <div className="guidance-box">
          <h2>You stay in control</h2>
          <ul className="checklist">
            <li>Preparing or copying a script never sends email.</li>
            <li>
              A check in Google catches changed data and missing attachments.
            </li>
            <li>You choose when to run the final send.</li>
          </ul>
        </div>
        <div className="guidance-box">
          <h3>Why Google Sheets?</h3>
          <p className="small muted">
            Your Google account handles delivery. This website does not need
            your password or store your contact list.
          </p>
        </div>
        <details className="plain-details">
          <summary>My Google data doesn’t match</summary>
          <p className="small muted">
            Excel and Google can display dates and numbers differently. Download
            the destination Google Sheet as Excel, upload that file here, and
            prepare a new script after reviewing it.
          </p>
        </details>
      </aside>
    </section>
  );
}
