/**
 * Self-contained, deliberately dependency-free engine shared by the browser and
 * exported Apps Script. Keep all runtime helpers inside this function.
 */
export function createMailEngine() {
  const operators = [
    "equals",
    "not_equals",
    "contains",
    "greater_than",
    "less_than",
    "is_empty",
    "not_empty",
  ];
  /** @param {unknown} value */
  function text(value) {
    return value == null ? "" : String(value);
  }
  /** @param {unknown[][]} matrix */
  function normalize(matrix) {
    if (!matrix.length) throw new Error("This worksheet is empty.");
    const width = matrix.reduce(
      (max, row) =>
        Math.max(
          max,
          row.reduce((last, cell, i) => (text(cell).trim() ? i + 1 : last), 0),
        ),
      0,
    );
    if (!width) throw new Error("This worksheet is empty.");
    if (
      width > 200 ||
      matrix.length > 50001 ||
      width * matrix.length > 1000000
    ) {
      throw new Error(
        "Use at most 50,000 data rows, 200 columns, and 1,000,000 cells per worksheet.",
      );
    }
    const headers = Array.from({ length: width }, (_, i) =>
      text(matrix[0][i]).trim(),
    );
    const seen = new Set();
    headers.forEach((header, i) => {
      if (!header)
        throw new Error(`Column ${i + 1} needs a header in the first row.`);
      if (/[{}]/.test(header))
        throw new Error(`Header "${header}" cannot contain braces.`);
      if (seen.has(header))
        throw new Error(
          `Duplicate header "${header}". Rename it before importing.`,
        );
      seen.add(header);
    });
    const rows = matrix
      .slice(1)
      .map((row, i) => ({
        rowNumber: i + 2,
        values: Object.fromEntries(
          headers.map((header, index) => [header, text(row[index])]),
        ),
      }))
      .filter((row) =>
        Object.values(row.values).some((value) => value.trim() !== ""),
      );
    return { headers, rows };
  }
  /** @param {string} template @param {Record<string,string>} values */
  function render(template, values) {
    const result = template.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, name) => {
      const key = name.trim();
      if (!Object.prototype.hasOwnProperty.call(values, key))
        throw new Error(`Unknown placeholder: ${key}`);
      return values[key];
    });
    // Validate syntax on the template, not on substituted cell text.
    if (/\{\{|\}\}/.test(template.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, ""))) {
      throw new Error("Use balanced {{Column}} placeholders.");
    }
    return result;
  }
  /** @param {string} value */
  function recipients(value) {
    const addresses = [
      ...new Set(
        value
          .split(/[\s,;]+/)
          .filter(Boolean)
          .map((item) => item.toLowerCase()),
      ),
    ].sort();
    if (!addresses.length) throw new Error("Recipient is empty.");
    if (addresses.length > 50)
      throw new Error("An email can have at most 50 recipients.");
    if (
      addresses.some(
        (address) =>
          !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(
            address,
          ) ||
          address.includes("..") ||
          address.length > 254 ||
          address.split("@")[0].length > 64 ||
          address.startsWith(".") ||
          address.includes(".@") ||
          address
            .split("@")[1]
            ?.split(".")
            .some(
              (label) =>
                label.startsWith("-") ||
                label.endsWith("-") ||
                label.length > 63,
            ),
      )
    ) {
      throw new Error(
        "Recipient must be a valid email address (separate multiple addresses with commas).",
      );
    }
    return addresses;
  }
  /** @param {string} value */
  function attachments(value) {
    return [
      ...new Set(
        value
          .split(/[\s,;]+/)
          .filter(Boolean)
          .map((token) => {
            const match = token.match(
              /^https:\/\/drive\.google\.com\/(?:file\/d\/([\w-]+)(?:\/[^\s?]*)?(?:\?[^\s]*)?|(?:open|uc)\?(?:[^\s]*&)?id=([\w-]+)(?:&[^\s]*)?)$/,
            );
            const id = match ? match[1] || match[2] : token;
            if (!/^[\w-]{15,}$/.test(id))
              throw new Error(
                "Attachment must be a Google Drive file URL or file ID.",
              );
            return id;
          }),
      ),
    ];
  }
  /** @param {{column:string,operator:string,value:string}[]} conditions @param {string[]} headers */
  function validateConditions(conditions, headers) {
    conditions.forEach((condition) => {
      if (!headers.includes(condition.column))
        throw new Error(`Filter column "${condition.column}" is missing.`);
      if (!operators.includes(condition.operator))
        throw new Error("Unknown filter operator.");
      if (
        ["greater_than", "less_than"].includes(condition.operator) &&
        (!condition.value.trim() || !Number.isFinite(Number(condition.value)))
      ) {
        throw new Error(
          `Filter for "${condition.column}" needs a plain number (for example 1200.50).`,
        );
      }
    });
  }
  /** @param {Record<string,string>} values @param {{column:string,operator:string,value:string}[]} conditions */
  function matches(values, conditions) {
    return conditions.every(({ column, operator, value }) => {
      if (!Object.prototype.hasOwnProperty.call(values, column))
        throw new Error(`Filter column "${column}" is missing.`);
      const cell = values[column].trim().toLowerCase();
      const expected = value.trim().toLowerCase();
      switch (operator) {
        case "equals":
          return cell === expected;
        case "not_equals":
          return cell !== expected;
        case "contains":
          return cell.includes(expected);
        case "is_empty":
          return cell === "";
        case "not_empty":
          return cell !== "";
        case "greater_than":
          return (
            cell !== "" &&
            Number.isFinite(Number(cell)) &&
            Number(cell) > Number(expected)
          );
        case "less_than":
          return (
            cell !== "" &&
            Number.isFinite(Number(cell)) &&
            Number(cell) < Number(expected)
          );
        default:
          throw new Error("Unknown filter operator.");
      }
    });
  }
  /**
   * @param {{headers:string[],rows:{rowNumber:number,values:Record<string,string>}[]}} sheet
   * @param {{conditions:{column:string,operator:string,value:string}[],to:string,subject:string,body:string,attachment:string}} config
   */
  function plan(sheet, config) {
    validateConditions(config.conditions, sheet.headers);
    const emptyValues = Object.fromEntries(
      sheet.headers.map((header) => [header, ""]),
    );
    [config.to, config.subject, config.body, config.attachment].forEach(
      (template) => render(template, emptyValues),
    );
    if (!config.to.trim() || !config.subject.trim() || !config.body.trim())
      throw new Error("Complete the recipient, subject, and message fields.");
    const selected = sheet.rows.filter((row) =>
      matches(row.values, config.conditions),
    );
    /** @type {{rowNumber:number,to:string,subject:string,body:string,attachmentIds:string[]}[]} */
    const emails = [];
    /** @type {{rowNumber:number,message:string}[]} */
    const errors = [];
    const seen = new Set();
    const usedRecipients = new Set();
    let duplicates = 0;
    selected.forEach((row) => {
      try {
        const to = recipients(render(config.to, row.values));
        const subject = render(config.subject, row.values);
        const body = render(config.body, row.values);
        const attachmentIds = attachments(
          render(config.attachment, row.values),
        );
        if (!subject.trim() || /[\r\n]/.test(subject) || subject.length > 250)
          throw new Error(
            "Subject must be nonempty, on one line, and at most 250 characters.",
          );
        if (!body.trim()) throw new Error("Message body is empty.");
        if (
          encodeURIComponent(body).replace(/%[A-F\d]{2}/gi, "x").length > 190000
        )
          throw new Error("Message body is too large (190 KB maximum).");
        if (attachmentIds.length > 250)
          throw new Error("An email can have at most 250 attachments.");
        const key = JSON.stringify([to, subject, body, attachmentIds]);
        if (seen.has(key)) {
          duplicates++;
          return;
        }
        if (to.some((address) => usedRecipients.has(address)))
          throw new Error(
            "This recipient already appears in another matching row with a different message. Resolve duplicates before exporting.",
          );
        seen.add(key);
        to.forEach((address) => usedRecipients.add(address));
        emails.push({
          rowNumber: row.rowNumber,
          to: to.join(","),
          subject,
          body,
          attachmentIds,
        });
      } catch (error) {
        errors.push({
          rowNumber: row.rowNumber,
          message: error instanceof Error ? error.message : String(error),
        });
      }
    });
    return { emails, errors, duplicates, matched: selected.length };
  }
  /** @param {{to:string,subject:string,body:string,attachmentIds:string[]}[]} emails */
  function canonical(emails) {
    return JSON.stringify(
      emails.map((email) => [
        email.to,
        email.subject,
        email.body,
        email.attachmentIds,
      ]),
    );
  }
  return {
    normalize,
    render,
    recipients,
    attachments,
    validateConditions,
    matches,
    plan,
    canonical,
  };
}
export const engine = createMailEngine();
