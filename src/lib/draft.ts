import type { Draft, Operator } from "./types";
export const DRAFT_KEY = "autosheets-draft-v1";
export function blankDraft(): Draft {
  return {
    version: 1,
    campaignId: "",
    sheetName: "",
    spreadsheetId: "",
    conditions: [],
    to: "",
    subject: "",
    body: "",
    attachment: "",
  };
}
export function readDraft(serialized: string): Draft {
  const value: unknown = JSON.parse(serialized);
  if (!value || typeof value !== "object") throw new Error("Invalid draft.");
  const draft = value as Record<string, unknown>;
  const keys = [
    "campaignId",
    "sheetName",
    "spreadsheetId",
    "to",
    "subject",
    "body",
    "attachment",
  ];
  if (
    draft.version !== 1 ||
    keys.some((key) => typeof draft[key] !== "string") ||
    !Array.isArray(draft.conditions) ||
    draft.conditions.length > 200
  )
    throw new Error("Draft format is not supported.");
  const operators: Operator[] = [
    "equals",
    "not_equals",
    "contains",
    "greater_than",
    "less_than",
    "is_empty",
    "not_empty",
  ];
  if (
    draft.conditions.some(
      (condition) =>
        !condition ||
        typeof condition.column !== "string" ||
        typeof condition.value !== "string" ||
        !operators.includes(condition.operator),
    )
  )
    throw new Error("Draft has invalid filters.");
  return {
    ...blankDraft(),
    ...Object.fromEntries(keys.map((key) => [key, draft[key]])),
    conditions: draft.conditions,
  } as Draft;
}
export function spreadsheetId(value: string) {
  const input = value.trim();
  return (
    input.match(
      /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/,
    )?.[1] || (/^[\w-]{20,}$/.test(input) ? input : "")
  );
}
