"use client";
import { useRef, useState } from "react";
import { CheckCircle2, FileSpreadsheet, UploadCloud } from "lucide-react";
import type { Sheet, Condition, Operator } from "@/lib/types";

export function SourcePanel({
  fileName,
  sheetName,
  sheetNames,
  busy,
  error,
  onUpload,
  onSelect,
  onCancel,
  rowCount,
  onDemo,
}: {
  fileName: string;
  sheetName: string;
  sheetNames: string[];
  busy: boolean;
  error: string;
  onUpload: (file: File) => void;
  onSelect: (name: string) => void;
  onCancel: () => void;
  rowCount?: number;
  onDemo: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  return (
    <section className="card" aria-labelledby="source-title">
      <div className="section-heading">
        <h2 id="source-title">Your contact list</h2>
        <FileSpreadsheet size={20} aria-hidden="true" />
      </div>
      <div
        className={`upload-area ${rowCount !== undefined ? "upload-complete" : ""} ${dragging ? "drag-active" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files[0];
          if (file && !busy) onUpload(file);
        }}
      >
        {rowCount !== undefined ? (
          <CheckCircle2 size={28} aria-hidden="true" />
        ) : (
          <UploadCloud size={32} aria-hidden="true" />
        )}
        <strong>
          {busy
            ? "Reading your spreadsheet…"
            : rowCount !== undefined
              ? `${rowCount.toLocaleString()} contacts loaded`
              : "Drag your spreadsheet here"}
        </strong>
        <span className="muted">
          {rowCount !== undefined
            ? fileName
            : "Excel (.xlsx, .xls) or CSV · up to 10 MB"}
        </span>
        <button
          type="button"
          className={`button ${rowCount !== undefined ? "secondary" : "primary"}`}
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {rowCount !== undefined
            ? "Choose a different file"
            : "Choose a spreadsheet"}
        </button>
        <input
          ref={input}
          className="sr-only"
          type="file"
          accept=".xlsx,.xls,.csv"
          aria-label="Choose spreadsheet"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onUpload(file);
            event.target.value = "";
          }}
        />
      </div>
      {busy && (
        <div role="status" className="inline-actions">
          <span>Processing locally. You can cancel at any time.</span>
          <button className="text-button" onClick={onCancel}>
            Cancel import
          </button>
        </div>
      )}
      {rowCount === undefined && !busy && !error && (
        <div className="sample-choice">
          <span className="small muted">Just exploring?</span>
          <button className="text-button" onClick={onDemo}>
            Try sample data <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
      {sheetNames.length > 0 && (
        <div className="field">
          <label htmlFor="worksheet">Worksheet</label>
          <p className="small muted">
            A worksheet is a tab inside your spreadsheet. Choose the one with
            your contacts.
          </p>
          <select
            id="worksheet"
            value={sheetName}
            disabled={busy}
            onChange={(event) => onSelect(event.target.value)}
          >
            {sheetNames.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
      )}
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      <p className="small muted">
        Your file stays on this device. Uploading it does not send any emails.
      </p>
    </section>
  );
}

const operators: [Operator, string][] = [
  ["equals", "Equals"],
  ["not_equals", "Does not equal"],
  ["contains", "Contains"],
  ["greater_than", "Greater than"],
  ["less_than", "Less than"],
  ["is_empty", "Is empty"],
  ["not_empty", "Is not empty"],
];
export function FilterPanel({
  sheet,
  conditions,
  onChange,
}: {
  sheet: Sheet;
  conditions: Condition[];
  onChange: (conditions: Condition[]) => void;
}) {
  return (
    <details
      className="card filter-card"
      open={conditions.length > 0 || undefined}
    >
      <summary>
        Choose who to include <span className="optional-label">Optional</span>
      </summary>
      <p className="muted small">
        Everyone is included by default. Add a rule to narrow the list—for
        example, Status equals Ready. With multiple rules, a row must match all
        of them.
      </p>
      {conditions.map((condition, index) => (
        <div className="filter-row" key={index}>
          <select
            aria-label={`Filter ${index + 1} column`}
            value={condition.column}
            onChange={(event) =>
              onChange(
                conditions.map((item, i) =>
                  i === index ? { ...item, column: event.target.value } : item,
                ),
              )
            }
          >
            {!sheet.headers.includes(condition.column) && (
              <option>{condition.column}</option>
            )}
            {sheet.headers.map((header) => (
              <option key={header}>{header}</option>
            ))}
          </select>
          <select
            aria-label={`Filter ${index + 1} operator`}
            value={condition.operator}
            onChange={(event) =>
              onChange(
                conditions.map((item, i) =>
                  i === index
                    ? { ...item, operator: event.target.value as Operator }
                    : item,
                ),
              )
            }
          >
            {operators.map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
          {!["is_empty", "not_empty"].includes(condition.operator) && (
            <input
              aria-label={`Filter ${index + 1} value`}
              placeholder="Value"
              value={condition.value}
              onChange={(event) =>
                onChange(
                  conditions.map((item, i) =>
                    i === index ? { ...item, value: event.target.value } : item,
                  ),
                )
              }
            />
          )}
          <button
            className="text-button danger"
            aria-label={`Remove filter ${index + 1}`}
            onClick={() => onChange(conditions.filter((_, i) => i !== index))}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        className="button secondary"
        disabled={conditions.length >= 200}
        onClick={() =>
          onChange([
            ...conditions,
            { column: sheet.headers[0], operator: "equals", value: "" },
          ])
        }
      >
        + Add condition
      </button>
      <p className="small muted">
        Text ignores capital letters and outer spaces. For number comparisons,
        enter a plain number such as 1200.
      </p>
    </details>
  );
}
