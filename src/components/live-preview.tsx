import { Eye, Mail } from "lucide-react";
import type { Draft, Plan } from "@/lib/types";
export function LivePreview({
  plan,
  draft,
  error,
  pending,
}: {
  plan: Plan | null;
  draft: Draft;
  error: string;
  pending: boolean;
}) {
  const email = plan?.emails[0];
  const missing = [
    !draft.to.trim() && "Choose your email column",
    !draft.subject.trim() && "Add a subject",
    !draft.body.trim() && "Write your message",
  ].filter(Boolean);
  return (
    <aside className="preview-aside" aria-label="Live email preview">
      <div className="preview-label">
        <Eye size={16} aria-hidden="true" />
        <strong>Live preview</strong>
        <span className="badge">Nothing sent</span>
      </div>
      <p className="small muted">
        See what one person will receive as you write.
      </p>
      <div className="mail-window" aria-busy={pending}>
        <div className="mail-window-top">
          <Mail size={17} aria-hidden="true" />
          <span>Your personalized email</span>
        </div>
        {email ? (
          <>
            <dl>
              <dt>To</dt>
              <dd>{email.to}</dd>
              <dt>Subject</dt>
              <dd>{email.subject}</dd>
            </dl>
            <div className="email-body">{email.body}</div>
            {email.attachmentIds.length > 0 && (
              <p className="small muted attachment-note">
                {email.attachmentIds.length} attachment(s) · Google will check
                access
              </p>
            )}
          </>
        ) : (
          <div className="preview-placeholder">
            <span className="empty-icon">
              <Mail size={26} aria-hidden="true" />
            </span>
            <h3>Your email will appear here</h3>
            <p className="muted small">
              Complete your email fields to see your first personalized message.
            </p>
          </div>
        )}
      </div>
      <div className="guidance-box">
        <h3>
          {missing.length
            ? "A little checklist"
            : plan?.errors.length || error
              ? "Something needs attention"
              : "Ready for a closer look"}
        </h3>
        {missing.length ? (
          <ul className="checklist">
            {missing.map((item) => (
              <li key={String(item)}>
                <span className="check-circle" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        ) : error ? (
          <p className="inline-error" role="status">
            {error} Check your columns and filters.
          </p>
        ) : plan?.errors.length ? (
          <p className="inline-error" role="status">
            {plan.errors.length} row(s) need attention. Continue to Review to
            see exactly what to fix.
          </p>
        ) : (
          <p className="small muted">
            {plan?.emails.length || 0} unique emails are ready to review. You
            can inspect every message in the next step.
          </p>
        )}
      </div>
    </aside>
  );
}
