import { ArrowLeft, Square } from "lucide-react";
import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { AppAction, AppState } from "../types";

interface Props {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
  onCancel: () => void;
  onBack: () => void;
}

export function RunConsole({ state, onCancel, onBack }: Props) {
  const { t } = useTranslation();
  const outputRef = useRef<HTMLDivElement>(null);
  // Follow new output only while the user is at the bottom, so scrolling up
  // to read an earlier line isn't undone by the next one.
  const stickToBottom = useRef(true);

  useEffect(() => {
    const el = outputRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [state.outputLines]);

  const isRunning = state.runStatus === "running";

  return (
    <div className="step-panel step-panel--console">
      <div className="console-header">
        <h2 className="step-title">
          {isRunning
            ? t("running")
            : state.runStatus === "error"
              ? t("error")
              : t("runComplete")}
        </h2>
        <div className="console-actions">
          {isRunning && (
            <button className="btn btn--danger" onClick={onCancel}>
              <Square size={14} fill="currentColor" strokeWidth={0} />
              {t("cancel")}
            </button>
          )}
          {!isRunning && (
            <button
              className="btn btn--ghost"
              onClick={onBack}
              style={{ display: "flex", alignItems: "center", gap: "6px" }}
            >
              <ArrowLeft size={14} />
              {t("back")}
            </button>
          )}
        </div>
      </div>

      <div
        className="console-output"
        ref={outputRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 24;
        }}
      >
        {state.outputLines.map((line, i) => (
          <ConsoleLine key={i} line={line} />
        ))}
        {state.outputLines.length === 0 && (
          <div className="console-line">{t("noOutput")}</div>
        )}
      </div>
    </div>
  );
}

// Lines never change once printed, so each new batch only renders new lines
// instead of re-rendering the whole (possibly huge) console.
const ConsoleLine = React.memo(function ConsoleLine({ line }: { line: string }) {
  return <div className={`console-line ${getLineClass(line)}`}>{line}</div>;
});

function getLineClass(line: string): string {
  if (
    line.includes("failed") ||
    line.includes("AssertionError") ||
    line.includes("[stderr]")
  ) {
    return "console-line--error";
  }
  if (line.includes("✓") || line.includes("passed")) {
    return "console-line--success";
  }
  if (
    line.startsWith("→") ||
    line.startsWith("  GET") ||
    line.startsWith("  POST") ||
    line.startsWith("  PUT") ||
    line.startsWith("  DELETE") ||
    line.startsWith("  PATCH")
  ) {
    return "console-line--request";
  }
  return "";
}
