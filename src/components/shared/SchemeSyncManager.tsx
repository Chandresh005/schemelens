import React, { useState } from "react";
import { RefreshCw, CheckCircle2, Database, AlertCircle } from "lucide-react";
import { useJourney } from "@/context/JourneyContext";
import type { GovernmentApiSyncResult } from "@/packages/engine/schemeSyncEngine";

export const SchemeSyncManager: React.FC = () => {
  const { syncGovernmentSchemes, schemes } = useJourney();
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<GovernmentApiSyncResult | null>(
    null
  );
  const [lastSync, setLastSync] = useState<string>(() =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  );

  const handleTriggerSync = async () => {
    setIsSyncing(true);
    setSyncStatus(null);
    try {
      const res = await syncGovernmentSchemes();
      setIsSyncing(false);
      setSyncStatus(res);
      setLastSync(res.timestamp);
    } catch {
      setIsSyncing(false);
      setSyncStatus({
        success: false,
        newSchemesCount: 0,
        addedCount: 0,
        totalSchemes: schemes.length,
        ingestedTitles: [],
        timestamp: lastSync,
        source: "myScheme.gov.in",
        error: "Failed to connect to Government Data API",
      });
    }
  };

  return (
    <div className="rounded-2xl border border-[#FFCD75]/35 bg-gradient-to-r from-[#FFCD75]/10 via-zinc-900/95 to-zinc-900/90 p-4 sm:p-5 shadow-lg">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        {/* Left: Engine Info */}
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFCD75]/15 border border-[#FFCD75]/40 text-[#FFCD75]">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-sm sm:text-base font-bold text-white">
                Live Government Scheme Ingestion Pipeline
              </h3>
              <span className="rounded border border-[#FFCD75]/50 bg-[#FFCD75]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FFCD75]">
                LIVE FEED ACTIVE
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-300">
              Automatically synchronizing central apex guidelines (NSFDC, NBCFDC, Stand-Up India, MoSJE) &amp;{" "}
              <span className="font-semibold text-white">data.gov.in</span> open datasets ({schemes.length} active schemes).
            </p>
          </div>
        </div>

        {/* Right: Sync Actions */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-4">
          <div className="text-right text-xs">
            <div className="text-zinc-400">
              Last Synced: <strong className="text-zinc-200">{lastSync}</strong>
            </div>
            <div className="font-semibold text-[#FFCD75]">
              Auto-Sync: Daily 00:00 UTC
            </div>
          </div>

          <button
            type="button"
            onClick={handleTriggerSync}
            disabled={isSyncing}
            className="inline-flex items-center gap-2 rounded-full bg-[#ea580c] hover:bg-[#c2410c] px-4 py-2 text-xs font-bold text-white shadow-md transition-all disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`}
            />
            <span>
              {isSyncing
                ? "Fetching Gov Schemes..."
                : "Sync with Government API"}
            </span>
          </button>
        </div>
      </div>

      {/* Sync Result Banner */}
      {syncStatus && (
        <div
          className={`mt-3.5 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
            syncStatus.success
              ? "border-[#FFCD75]/40 bg-[#FFCD75]/10 text-[#FFCD75]"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {syncStatus.success ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>
            {syncStatus.success
              ? `Success! Synchronized ${syncStatus.newSchemesCount} schemes from myScheme.gov.in & data.gov.in (${syncStatus.totalSchemes} total active schemes). Next-gen schemes (PM-AJAY 4.5% grants, NBCFDC Green Business 4% loans, Swachhta Udyami 4% loans & PM Vishwakarma 5% artisan credit) are now active.`
              : syncStatus.error}
          </span>
        </div>
      )}
    </div>
  );
};
