import "./style.css";

import { ExternalLink, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import ShinyText from "./components/ShinyText";
import SpotlightCard from "./components/SpotlightCard";
import { ActivityLog } from "./components/popup/ActivityLog";
import { AuthBar } from "./components/popup/AuthBar";
import { ControlPanel } from "./components/popup/ControlPanel";
import { SavedJobsBanner } from "./components/popup/SavedJobsBanner";
import { StatsGrid } from "./components/popup/StatsGrid";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { resolveStrategyForUrl } from "./core/registry";
import type {
  AuthSession,
  AutoApplyState,
  ExtensionMessage,
  ExtensionStatusResponse,
} from "./core/types";
import { cn } from "./lib/utils";
import { getDashboardUrl } from "./services/api";
import { STORAGE_KEYS } from "./services/storage";

const INSTAHYRE_OPPORTUNITIES_URL =
  "https://www.instahyre.com/candidate/opportunities/?matching=true";

const STATUS_BADGE_CLASSES: Record<AutoApplyState["status"], string> = {
  idle: "border-zinc-700 bg-zinc-900 text-zinc-300",
  running: "border-blue-500/40 bg-blue-500/15 text-blue-300",
  completed: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  stopped: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  error: "border-red-500/40 bg-red-500/15 text-red-300",
};

function IndexPopup() {
  const [tabId, setTabId] = useState<number | null>(null);
  const [tabUrl, setTabUrl] = useState<string>("");
  const [matchedStrategy, setMatchedStrategy] = useState<string | null>(null);
  const [state, setState] = useState<AutoApplyState | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [savedSummary, setSavedSummary] = useState({
    pendingCount: 0,
    hrEmailCount: 0,
  });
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

  const sendToBackground = useCallback(
    (
      message: ExtensionMessage,
      onDone?: (response?: ExtensionStatusResponse) => void
    ) => {
      chrome.runtime.sendMessage(
        message,
        (response?: ExtensionStatusResponse) => {
          if (chrome.runtime.lastError) {
            setError(chrome.runtime.lastError.message ?? "Extension error");
            onDone?.(undefined);
            return;
          }
          if (response && !response.ok && response.error) {
            setError(response.error);
          } else {
            setError(null);
          }
          onDone?.(response);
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

    sendToBackground({ type: "GET_AUTH_SESSION" }, (res) => {
      if (res?.session !== undefined) {
        setSession(res.session);
      }
    });

    sendToBackground({ type: "GET_SAVED_SUMMARY" }, (res) => {
      if (res?.savedSummary) {
        setSavedSummary(res.savedSummary);
      }
    });

    const handleStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ) => {
      if (areaName !== "local") {
        return;
      }
      const nextState = changes[STORAGE_KEYS.AUTO_APPLY_STATE]?.newValue as
        | AutoApplyState
        | undefined;
      if (nextState) {
        setState(nextState);
      }
      if (changes[STORAGE_KEYS.LOCAL_SAVED_JOBS]) {
        sendToBackground({ type: "GET_SAVED_SUMMARY" }, (res) => {
          if (res?.savedSummary) {
            setSavedSummary(res.savedSummary);
          }
        });
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, [sendToActiveTab, sendToBackground]);

  const handleSignIn = () => {
    setAuthLoading(true);
    sendToBackground({ type: "GOOGLE_SIGN_IN" }, (res) => {
      setAuthLoading(false);
      if (res?.ok && res.session) {
        setSession(res.session);
      }
    });
  };

  const handleSignOut = () => {
    sendToBackground({ type: "GOOGLE_SIGN_OUT" }, () => {
      setSession(null);
    });
  };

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

  const handleOpenDashboard = () => {
    chrome.tabs.create({ url: getDashboardUrl() });
  };

  const isRunning = state?.status === "running";
  const status = state?.status ?? "idle";

  return (
    <div className="w-[360px] bg-zinc-950 p-4 text-zinc-50 antialiased">
      <header className="mb-3 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <ShinyText
              text="AutoApply"
              color="#f4f4f5"
              shineColor="#34d399"
              speed={isRunning ? 1.6 : 3.2}
              disabled={!isRunning}
              className="text-base font-bold tracking-tight"
            />
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            Strategy:{" "}
            <span className="font-medium text-zinc-200">
              {matchedStrategy ?? "None detected"}
            </span>
          </p>
        </div>
        <Badge
          variant="outline"
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
            STATUS_BADGE_CLASSES[status]
          )}>
          {status}
        </Badge>
      </header>

      <AuthBar
        session={session}
        loading={authLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {!matchedStrategy ? (
        <div className="space-y-2.5">
          <SpotlightCard
            theme="dark"
            spotlightColor="rgba(59, 130, 246, 0.45)"
            intensity={0.22}
            className="!rounded-xl !p-3.5">
            <p className="mb-2.5 text-xs leading-relaxed text-zinc-300">
              Open an InstaHyre opportunities page to run auto-apply and save
              external company-site jobs.
            </p>
            {tabUrl ? (
              <p className="mb-3 break-all rounded-md border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 text-[11px] text-zinc-400">
                {tabUrl}
              </p>
            ) : null}
            <Button
              type="button"
              onClick={handleOpenInstahyre}
              className="w-full bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500">
              <ExternalLink className="h-3.5 w-3.5" />
              Open InstaHyre Opportunities
            </Button>
          </SpotlightCard>

          <SavedJobsBanner
            pendingCount={savedSummary.pendingCount}
            hrEmailCount={savedSummary.hrEmailCount}
            onOpenDashboard={handleOpenDashboard}
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          <StatsGrid
            appliedCount={state?.appliedCount ?? 0}
            savedCount={state?.savedCount ?? 0}
            skippedCount={state?.skippedCount ?? 0}
          />

          <SavedJobsBanner
            pendingCount={savedSummary.pendingCount}
            hrEmailCount={savedSummary.hrEmailCount}
            onOpenDashboard={handleOpenDashboard}
          />

          <ControlPanel
            delayMs={delayMs}
            isRunning={isRunning}
            onDelayChange={setDelayMs}
            onStart={handleStart}
            onStop={handleStop}
          />

          {error ? (
            <div className="rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-[11px] text-red-300">
              {error}
            </div>
          ) : null}

          <ActivityLog logs={state?.logs ?? []} />
        </div>
      )}
    </div>
  );
}

export default IndexPopup;
