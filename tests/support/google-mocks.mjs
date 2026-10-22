import { createHash } from "node:crypto";
export const hash = (text) => createHash("sha256").update(text).digest("hex");
export function googleMocks(matrix, options = {}) {
  const state = {
    matrix,
    sent: [],
    logs: [],
    ledger: null,
    quota: options.quota ?? 100,
    attachmentFailure: false,
    sendFailure: false,
    released: 0,
    lock: true,
    properties: new Map(),
    now: 0,
  };
  function table(initial = []) {
    const data = initial;
    return {
      data,
      getLastRow: () => data.length,
      getDataRange: () => ({ getValues: () => data.map((row) => [...row]) }),
      appendRow: (row) => data.push([...row]),
      getRange: (row, col) => ({
        setValues: (values) =>
          values.forEach((cells, y) =>
            cells.forEach((value, x) => {
              data[row - 1 + y] ||= [];
              data[row - 1 + y][col - 1 + x] = value;
            }),
          ),
      }),
    };
  }
  const book = {
    getId: () => options.spreadsheetId || "abcdefghijklmnopqrst123456",
    getSheetByName: (name) =>
      name === "_AutoSheets_SendLog"
        ? state.ledger
        : name === "Contacts"
          ? {
              getLastRow: () => state.matrix.length,
              getLastColumn: () => state.matrix[0]?.length || 0,
              getRange: () => ({ getDisplayValues: () => state.matrix }),
            }
          : null,
    insertSheet: () => {
      state.ledger = table();
      return state.ledger;
    },
  };
  const services = {
    SpreadsheetApp: { getActiveSpreadsheet: () => book, flush() {} },
    MailApp: {
      getRemainingDailyQuota: () => state.quota,
      sendEmail: (email) => {
        if (state.sendFailure) throw new Error("Unknown delivery outcome");
        state.sent.push(email);
      },
    },
    DriveApp: {
      getFileById: () => {
        if (state.attachmentFailure) throw new Error("Attachment denied");
        return {
          isTrashed: () => false,
          getBlob: () => ({ getBytes: () => [1, 2, 3] }),
        };
      },
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: "sha256" },
      Charset: { UTF_8: "utf8" },
      computeDigest: (_, value) => [
        ...createHash("sha256").update(value).digest(),
      ],
    },
    LockService: {
      getDocumentLock: () => ({
        tryLock: () => state.lock,
        releaseLock: () => {
          state.released++;
        },
      }),
    },
    PropertiesService: {
      getDocumentProperties: () => ({
        getProperty: (key) => state.properties.get(key),
        setProperty: (key, value) => state.properties.set(key, value),
        deleteProperty: (key) => state.properties.delete(key),
      }),
    },
    Logger: { log: (line) => state.logs.push(line) },
  };
  return { services, state };
}
