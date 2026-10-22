export type Operator =
  | "equals"
  | "not_equals"
  | "contains"
  | "greater_than"
  | "less_than"
  | "is_empty"
  | "not_empty";
export type Condition = { column: string; operator: Operator; value: string };
export type Sheet = {
  headers: string[];
  rows: { rowNumber: number; values: Record<string, string> }[];
};
export type Draft = {
  version: 1;
  campaignId: string;
  sheetName: string;
  spreadsheetId: string;
  conditions: Condition[];
  to: string;
  subject: string;
  body: string;
  attachment: string;
};
export type Email = {
  rowNumber: number;
  to: string;
  subject: string;
  body: string;
  attachmentIds: string[];
};
export type Plan = {
  emails: Email[];
  errors: { rowNumber: number; message: string }[];
  duplicates: number;
  matched: number;
};
