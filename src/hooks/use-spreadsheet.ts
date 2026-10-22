"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Sheet } from "@/lib/types";

export function useSpreadsheet() {
  const worker = useRef<Worker | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const generation = useRef(0);
  const [state, setState] = useState<{
    fileName: string;
    sheetName: string;
    sheetNames: string[];
    sheet: Sheet | null;
    busy: boolean;
    error: string;
  }>({
    fileName: "",
    sheetName: "",
    sheetNames: [],
    sheet: null,
    busy: false,
    error: "",
  });
  const stop = useCallback(() => {
    generation.current++;
    worker.current?.terminate();
    worker.current = null;
    if (timer.current) clearTimeout(timer.current);
  }, []);
  useEffect(() => stop, [stop]);
  const reset = useCallback(() => {
    stop();
    setState({
      fileName: "",
      sheetName: "",
      sheetNames: [],
      sheet: null,
      busy: false,
      error: "",
    });
  }, [stop]);
  function armTimeout() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      stop();
      setState((previous) => ({
        ...previous,
        sheet: null,
        busy: false,
        error: "Import took too long and was stopped. Try a smaller file.",
      }));
    }, 20000);
  }
  async function upload(file: File, preferredSheet?: string) {
    stop();
    const current = generation.current;
    const error = !/\.(xlsx|xls|csv)$/i.test(file.name)
      ? "Choose an XLSX, XLS, or CSV file."
      : file.size > 10 * 1024 * 1024
        ? "File exceeds the 10 MB limit."
        : file.size === 0
          ? "This file is empty."
          : "";
    setState({
      fileName: file.name,
      sheetName: "",
      sheetNames: [],
      sheet: null,
      busy: !error,
      error,
    });
    if (error) return;
    try {
      const instance = new Worker("/spreadsheet-worker.js", { type: "module" });
      worker.current = instance;
      instance.onmessage = (
        event: MessageEvent<{
          sheetName: string;
          sheetNames: string[];
          sheet: Sheet;
          error?: string;
        }>,
      ) => {
        if (generation.current !== current) return;
        if (timer.current) clearTimeout(timer.current);
        const result = event.data;
        setState((previous) =>
          result.error
            ? {
                ...previous,
                sheetName: result.sheetName,
                sheetNames: result.sheetNames,
                busy: false,
                sheet: null,
                error: result.error,
              }
            : { ...previous, ...result, busy: false, error: "" },
        );
      };
      instance.onerror = () => {
        stop();
        setState((previous) => ({
          ...previous,
          busy: false,
          sheet: null,
          error: "The spreadsheet reader failed. Please upload the file again.",
        }));
      };
      armTimeout();
      const buffer = await file.arrayBuffer();
      if (generation.current === current)
        instance.postMessage({ buffer, sheetName: preferredSheet }, [buffer]);
    } catch {
      if (generation.current !== current) return;
      stop();
      setState((previous) => ({
        ...previous,
        busy: false,
        sheet: null,
        error: "Unable to read this file. Please try again.",
      }));
    }
  }
  function select(sheetName: string) {
    if (!worker.current) return;
    setState((previous) => ({
      ...previous,
      sheetName,
      sheet: null,
      busy: true,
      error: "",
    }));
    armTimeout();
    worker.current.postMessage({ sheetName });
  }
  return { ...state, upload, select, reset };
}
