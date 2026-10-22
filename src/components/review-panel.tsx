"use client";
import { useState } from "react";
import type { Plan } from "@/lib/types";
export function ReviewPanel({
  plan,
  error,
  pending,
}: {
  plan: Plan | null;
  error: string;
  pending: boolean;
}) {
  const [page, setPage] = useState(0);
  const last = Math.max(0, Math.ceil((plan?.emails.length || 0) / 5) - 1);
  const current = Math.min(page, last);
  return (
    <section
      className="card"
      aria-labelledby="review-title"
      aria-busy={pending}
    >
      <div className="section-heading">
        <h2 id="review-title">Check your emails</h2>
      </div>
      <p className="small muted">
        Check the names, addresses, and message text. Nothing has been sent. Use
        the buttons below to look through all your emails.
      </p>
      {pending && <p role="status">Updating preview…</p>}
      {error && (
        <p className="notice" role="status">
          {error}
        </p>
      )}
      {plan && (
        <>
          <div className="stats">
            <div>
              <strong>{plan.emails.length.toLocaleString()}</strong>
              <span>emails ready</span>
            </div>
            <div>
              <strong>{plan.duplicates}</strong>
              <span>identical copies skipped</span>
            </div>
            <div>
              <strong>{plan.errors.length}</strong>
              <span>rows need attention</span>
            </div>
          </div>
          {plan.errors.length > 0 && (
            <div className="notice error" role="alert">
              <strong>
                Fix these rows in your spreadsheet, then upload the updated
                file.
              </strong>
              <ul>
                {plan.errors.slice(0, 20).map((error) => (
                  <li key={error.rowNumber}>
                    Row {error.rowNumber}: {error.message}
                  </li>
                ))}
              </ul>
              {plan.errors.length > 20 && (
                <p>Showing the first 20 of {plan.errors.length} issues.</p>
              )}
            </div>
          )}
          {!plan.matched && (
            <p className="notice">No rows match your filters.</p>
          )}
          {plan.emails.slice(current * 5, current * 5 + 5).map((email) => (
            <article className="email-preview" key={email.rowNumber}>
              <div className="preview-top">
                <span className="eyebrow">
                  Spreadsheet row {email.rowNumber}
                </span>
                <span className="badge">Plain text</span>
              </div>
              <dl>
                <dt>To</dt>
                <dd>{email.to}</dd>
                <dt>Subject</dt>
                <dd>{email.subject}</dd>
              </dl>
              <div className="email-body">{email.body}</div>
              {email.attachmentIds.length > 0 && (
                <p className="small attachment-list">
                  Attachment IDs: {email.attachmentIds.join(", ")} · access not
                  yet verified
                </p>
              )}
            </article>
          ))}
          {plan.emails.length > 0 && (
            <div className="pagination">
              <button
                className="button secondary"
                disabled={current === 0}
                onClick={() => setPage(current - 1)}
              >
                Previous 5
              </button>
              <span>
                Page {current + 1} of {last + 1}
              </span>
              <button
                className="button secondary"
                disabled={current >= last}
                onClick={() => setPage(current + 1)}
              >
                Next 5
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
