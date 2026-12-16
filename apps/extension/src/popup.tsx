import { useCallback, useEffect, useState } from "react";
import { resolveStrategyForUrl } from "./core/registry";
import type {
  AutoApplyState,
  ExtensionMessage,
  ExtensionStatusResponse,
} from "./core/types";

const INSTAHYRE_OPPORTUNITIES_URL =
  "https://www.instahyre.com/candidate/opportunities/?matching=true";
const STORAGE_KEY = "autoApplyState";

const STATUS_BADGE_COLORS: Record<
  AutoApplyState["status"],
  { bg: string; text: string }
> = {
  idle: { bg: "#e2e8f0", text: "#334155" },
  running: { bg: "#dbeafe", text: "#1d4ed8" },
  completed: { bg: "#dcfce7", text: "#15803d" },
  stopped: { bg: "#fef3c7", text: "#b45309" },
  error: { bg: "#fee2e2", text: "#b91c1c" },
};

function IndexPopup() {
  const [tabId, setTabId] = useState<number | null>(null);
  const [tabUrl, setTabUrl] = useState<string>("");
  const [matchedStrategy, setMatchedStrategy] = useState<string | null>(null);
  const [state, setState] = useState<AutoApplyState | null>(null);
  const [delayMs, setDelayMs] = useState<number>(2500);
  const [error, setError] = useState<string | null>(null);

  const sendToActiveTab = useCallback(
    (targetTabId: number, message: ExtensionMessage) => {
      chrome.tabs.sendMessage(
        targetTabId,
        message,
        (response?: ExtensionStatusResponse) => {
          if (chrome.runtime.lastError) {
            setError(
              "Content script is not ready yet. Reload the InstaHyre page and try again."
            );
            return;
          }
          setError(null);
          if (response?.state) {
            setState(response.state);
          }
        }
      );
    },
    []
  );

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0];
      if (!activeTab?.id || !activeTab.url) {
        return;
      }

      setTabId(activeTab.id);
      setTabUrl(activeTab.url);

      const strategy = resolveStrategyForUrl(activeTab.url);
      setMatchedStrategy(strategy ? strategy.name : null);

      if (strategy) {
        sendToActiveTab(activeTab.id, { type: "GET_STATUS" });
      }
    });

    const handleStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ) => {
      if (areaName !== "local") {
        return;
      }
      const nextValue = changes[STORAGE_KEY]?.newValue as
        | AutoApplyState
        | undefined;
      if (nextValue) {
        setState(nextValue);
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, [sendToActiveTab]);

  const handleStart = () => {
    if (tabId === null) {
      return;
    }
    sendToActiveTab(tabId, {
      type: "START_AUTO_APPLY",
      config: { actionDelayMs: delayMs },
    });
  };

  const handleStop = () => {
    if (tabId === null) {
      return;
    }
    sendToActiveTab(tabId, { type: "STOP_AUTO_APPLY" });
  };

  const handleOpenInstahyre = () => {
    chrome.tabs.create({ url: INSTAHYRE_OPPORTUNITIES_URL });
  };

  const isRunning = state?.status === "running";
  const badgeStyle = state
    ? STATUS_BADGE_COLORS[state.status]
    : STATUS_BADGE_COLORS.idle;

  return (
    <div
      style={{
        width: 340,
        padding: 16,
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        color: "#0f172a",
        backgroundColor: "#ffffff",
      }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}>
        <div>
          <h1 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
            AutoApply
          </h1>
          <p style={{ fontSize: 12, color: "#64748b", margin: "2px 0 0" }}>
            Strategy: {matchedStrategy ?? "None detected"}
          </p>
        </div>
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            textTransform: "uppercase",
            padding: "4px 8px",
            borderRadius: 999,
            backgroundColor: badgeStyle.bg,
            color: badgeStyle.text,
          }}>
          {state?.status ?? "idle"}
        </span>
      </div>

      {!matchedStrategy ? (
        <div
          style={{
            padding: 12,
            borderRadius: 8,
            backgroundColor: "#f8fafc",
            border: "1px solid #e2e8f0",
            fontSize: 12,
          }}>
          <p style={{ margin: "0 0 10px", color: "#475569" }}>
            Open an InstaHyre opportunities page to run auto-apply.
          </p>
          {tabUrl ? (
            <p
              style={{
                margin: "0 0 10px",
                color: "#94a3b8",
                wordBreak: "break-all",
                fontSize: 11,
              }}>
              Current tab: {tabUrl}
            </p>
          ) : null}
          <button
            type="button"
            onClick={handleOpenInstahyre}
            style={{
              width: "100%",
              padding: "8px 12px",
              borderRadius: 6,
              border: "none",
              backgroundColor: "#2563eb",
              color: "#ffffff",
              fontWeight: 600,
              cursor: "pointer",
            }}>
            Open InstaHyre Opportunities
          </button>
        </div>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 8,
              marginBottom: 12,
            }}>
            <div
              style={{
                padding: 10,
                borderRadius: 8,
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
              }}>
              <div style={{ fontSize: 11, color: "#64748b" }}>Applied</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>
                {state?.appliedCount ?? 0}
              </div>
            </div>
            <div
              style={{
                padding: 10,
                borderRadius: 8,
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
              }}>
              <div style={{ fontSize: 11, color: "#64748b" }}>Skipped</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>
                {state?.skippedCount ?? 0}
              </div>
            </div>
          </div>

          <label
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 12,
              color: "#475569",
              marginBottom: 12,
            }}>
            <span>Delay between applies (ms)</span>
            <input
              type="number"
              min={500}
              step={250}
              value={delayMs}
              disabled={isRunning}
              onChange={(e) => setDelayMs(Number(e.target.value) || 2500)}
              style={{
                width: 88,
                padding: "4px 8px",
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                fontSize: 12,
              }}
            />
          </label>

          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <button
              type="button"
              onClick={handleStart}
              disabled={isRunning}
              style={{
                flex: 1,
                padding: "9px 12px",
                borderRadius: 6,
                border: "none",
                backgroundColor: isRunning ? "#93c5fd" : "#16a34a",
                color: "#ffffff",
                fontWeight: 600,
                cursor: isRunning ? "not-allowed" : "pointer",
              }}>
              {isRunning ? "Running..." : "Start Auto Apply"}
            </button>
            <button
              type="button"
              onClick={handleStop}
              disabled={!isRunning}
              style={{
                padding: "9px 12px",
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                backgroundColor: "#ffffff",
                color: isRunning ? "#b91c1c" : "#94a3b8",
                fontWeight: 600,
                cursor: isRunning ? "pointer" : "not-allowed",
              }}>
              Stop
            </button>
          </div>

          {error ? (
            <div
              style={{
                padding: 8,
                borderRadius: 6,
                backgroundColor: "#fee2e2",
                color: "#b91c1c",
                fontSize: 11,
                marginBottom: 10,
              }}>
              {error}
            </div>
          ) : null}

          <div
            style={{
              padding: 8,
              borderRadius: 8,
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              maxHeight: 140,
              overflowY: "auto",
              fontSize: 11,
            }}>
            <div
              style={{
                fontWeight: 600,
                color: "#475569",
                marginBottom: 4,
              }}>
              Activity Log
            </div>
            {state?.logs.length ? (
              state.logs
                .slice()
                .reverse()
                .map((entry, idx) => (
                  <div
                    key={`${entry.timestamp}-${idx}`}
                    style={{
                      padding: "2px 0",
                      color:
                        entry.level === "error"
                          ? "#b91c1c"
                          : entry.level === "warn"
                            ? "#b45309"
                            : entry.level === "success"
                              ? "#15803d"
                              : "#334155",
                    }}>
                    [{entry.timestamp}] {entry.message}
                  </div>
                ))
            ) : (
              <div style={{ color: "#94a3b8" }}>No activity yet.</div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default IndexPopup;

