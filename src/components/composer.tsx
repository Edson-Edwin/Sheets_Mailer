"use client";
import { useRef, useState } from "react";
import { Paperclip, Sparkles } from "lucide-react";
import type { Draft } from "@/lib/types";
type Field = "to" | "subject" | "body" | "attachment";
const fieldLabels: Record<Field, string> = {
  to: "recipient field",
  subject: "subject",
  body: "message",
  attachment: "attachments",
};
export function Composer({
  draft,
  headers,
  onChange,
}: {
  draft: Draft;
  headers: string[];
  onChange: (draft: Draft) => void;
}) {
  const [target, setTarget] = useState<Field>("body");
  const [customRecipient, setCustomRecipient] = useState(false);
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const controls = useRef<
    Partial<Record<Field, HTMLInputElement | HTMLTextAreaElement | null>>
  >({});
  const recipientColumn =
    headers.find((header) => draft.to === `{{${header}}}`) || "";
  const suggestedColumn = headers.find((header) =>
    /^(e[- ]?mail|email address|recipient email)$/i.test(header),
  );
  const nameColumn = headers.find((header) =>
    /^(name|first name|firstname|full name)$/i.test(header),
  );
  const useCustom = customRecipient || (!!draft.to && !recipientColumn);
  function insert(header: string) {
    const control = controls.current[target];
    const start = control?.selectionStart ?? draft[target].length;
    const end = control?.selectionEnd ?? start;
    const token = `{{${header}}}`;
    onChange({
      ...draft,
      [target]:
        draft[target].slice(0, start) + token + draft[target].slice(end),
    });
    requestAnimationFrame(() => {
      control?.focus();
      control?.setSelectionRange(start + token.length, start + token.length);
    });
  }
  function starter() {
    if (
      (draft.subject || draft.body) &&
      !window.confirm(
        "Replace your subject and message with a starter email? Your recipients and attachments will stay the same.",
      )
    )
      return;
    onChange({
      ...draft,
      to: draft.to || (suggestedColumn ? `{{${suggestedColumn}}}` : ""),
      subject: "A quick check-in",
      body: `Hi ${nameColumn ? `{{${nameColumn}}}` : "there"},\n\nI hope you're doing well. I wanted to check in and see if you have any questions.\n\nThank you!`,
    });
  }
  return (
    <section className="card composer-card" aria-labelledby="compose-title">
      <div className="section-heading">
        <div>
          <h2 id="compose-title">One email, personalized for everyone</h2>
          <p className="muted small">
            Write once. We’ll fill in each person’s details from your file.
          </p>
        </div>
      </div>
      <div className="field">
        <label htmlFor="recipient-column">
          Where are the email addresses?{" "}
          <span className="required-label" aria-hidden="true">
            Required
          </span>
        </label>
        <select
          id="recipient-column"
          aria-required="true"
          value={useCustom ? "__custom__" : recipientColumn}
          onChange={(event) => {
            const value = event.target.value;
            setCustomRecipient(value === "__custom__");
            if (value !== "__custom__") {
              setTarget("body");
              onChange({ ...draft, to: value ? `{{${value}}}` : "" });
            }
          }}
          aria-describedby="recipient-help"
        >
          <option value="">Choose a column…</option>
          {headers.map((header) => (
            <option key={header} value={header}>
              {header}
              {header === suggestedColumn ? " (suggested)" : ""}
            </option>
          ))}
          <option value="__custom__">Enter an address or custom value</option>
        </select>
        <p className="small muted" id="recipient-help">
          Each matching row becomes a separate email. Choose the column that
          contains addresses such as alex@example.com.
        </p>
      </div>
      {useCustom && (
        <div className="field">
          <label htmlFor="email-to">To</label>
          <input
            id="email-to"
            ref={(node) => {
              controls.current.to = node;
            }}
            value={draft.to}
            placeholder="alex@example.com or {{Email}}"
            onFocus={() => setTarget("to")}
            onChange={(event) => onChange({ ...draft, to: event.target.value })}
          />
          <p className="small muted">
            A fixed address receives every matching row. Separate multiple
            addresses with commas.
          </p>
        </div>
      )}
      <div className="field">
        <label htmlFor="email-subject">
          Subject{" "}
          <span className="required-label" aria-hidden="true">
            Required
          </span>
        </label>
        <input
          id="email-subject"
          required
          ref={(node) => {
            controls.current.subject = node;
          }}
          value={draft.subject}
          placeholder="What is your email about?"
          onFocus={() => setTarget("subject")}
          onChange={(event) =>
            onChange({ ...draft, subject: event.target.value })
          }
        />
      </div>
      <div className="personalize-box">
        <div className="inline-actions">
          <Sparkles size={16} aria-hidden="true" />
          <strong>Add a personal detail</strong>
        </div>
        <p className="small muted">
          Click a column below to insert it into your{" "}
          <strong>{fieldLabels[target]}</strong>. For example,{" "}
          <code>{"{{Name}}"}</code> becomes the person’s name.
        </p>
        <div className="chips">
          {headers.map((header) => (
            <button
              type="button"
              className="chip"
              key={header}
              onClick={() => insert(header)}
            >
              {header}
              <span aria-hidden="true"> +</span>
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <div className="label-row">
          <label htmlFor="email-body">
            Message{" "}
            <span className="required-label" aria-hidden="true">
              Required
            </span>
          </label>
          <button className="text-button" onClick={starter}>
            <Sparkles size={14} aria-hidden="true" />
            Use a starter email
          </button>
        </div>
        <textarea
          id="email-body"
          required
          ref={(node) => {
            controls.current.body = node;
          }}
          rows={10}
          value={draft.body}
          placeholder="Write your message here. Start with a greeting, add your update, and sign off with your name."
          onFocus={() => setTarget("body")}
          onChange={(event) => onChange({ ...draft, body: event.target.value })}
        />
      </div>
      <div className="attachment-section">
        <button
          className="text-button"
          aria-expanded={attachmentOpen || !!draft.attachment}
          aria-controls="attachment-field"
          onClick={() => setAttachmentOpen(!attachmentOpen)}
        >
          <Paperclip size={16} aria-hidden="true" />
          {attachmentOpen || draft.attachment
            ? "Attachments"
            : "Add an attachment"}{" "}
          <span className="optional-label">Optional</span>
        </button>
        <div
          id="attachment-field"
          hidden={!attachmentOpen && !draft.attachment}
        >
          <div className="field">
            <label htmlFor="email-attachment">Attachments · optional</label>
            <input
              id="email-attachment"
              ref={(node) => {
                controls.current.attachment = node;
              }}
              value={draft.attachment}
              placeholder="Paste a Google Drive file link"
              onFocus={() => setTarget("attachment")}
              onChange={(event) =>
                onChange({ ...draft, attachment: event.target.value })
              }
            />
            <p className="small muted">
              Use a Drive file link, a file ID, or a column such as{" "}
              {"{{Attachment}}"}. Google checks access before sending. Separate
              multiple files with commas.
            </p>
          </div>
        </div>
      </div>
      <p className="small muted">
        Plain-text emails keep your message simple. Nothing is sent from this
        page.
      </p>
    </section>
  );
}
