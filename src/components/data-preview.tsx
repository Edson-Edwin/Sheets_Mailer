"use client";
import { useState } from "react";
import type { Sheet } from "@/lib/types";
export function DataPreview({ headers, rows }: Sheet) {
  const [page, setPage] = useState(0);
  const [json, setJson] = useState(false);
  const last = Math.max(0, Math.ceil(rows.length / 50) - 1);
  const current = Math.min(page, last);
  const visible = rows.slice(current * 50, current * 50 + 50);
  return (
    <details className="card data-card">
      <summary>
        View your contacts{" "}
        <span className="badge">
          {rows.length.toLocaleString()} included rows
        </span>
      </summary>
      <div className="inline-actions">
        <p className="small muted">50 rows per page</p>
        <button
          className="text-button"
          aria-pressed={json}
          onClick={() => setJson(!json)}
        >
          {json ? "Show table" : "Show raw data (advanced)"}
        </button>
      </div>
      {json ? (
        <pre className="code-block">
          {JSON.stringify(
            visible.map((row) => row.values),
            null,
            2,
          )}
        </pre>
      ) : (
        <div
          className="table-scroll"
          tabIndex={0}
          role="region"
          aria-label="Spreadsheet data"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">Row</th>
                {headers.map((header) => (
                  <th scope="col" key={header}>
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.rowNumber}>
                  <th scope="row">{row.rowNumber}</th>
                  {headers.map((header) => (
                    <td key={header}>{row.values[header]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!rows.length && <p className="muted">No rows match these conditions.</p>}
      <div className="pagination">
        <button
          className="button secondary"
          disabled={current === 0}
          onClick={() => setPage(current - 1)}
        >
          Previous
        </button>
        <span>
          Page {current + 1} of {last + 1}
        </span>
        <button
          className="button secondary"
          disabled={current >= last}
          onClick={() => setPage(current + 1)}
        >
          Next
        </button>
      </div>
    </details>
  );
}
