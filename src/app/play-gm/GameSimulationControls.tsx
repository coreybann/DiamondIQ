"use client";

import {
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";

import {
  getFranchise,
  GM_FRANCHISE_UPDATED_EVENT,
  type FranchiseSave,
} from "@/lib/play-gm/franchiseStorage";

import {
  advanceFranchiseDay,
} from "@/lib/play-gm/advanceFranchiseDay";

import {
  loadFranchiseDayInputs,
} from "@/lib/play-gm/loadFranchiseDayInputs";

export default function GameSimulationControls({
  franchiseId,
  onSimulationStateChange,
}: {
  franchiseId: string;
  onSimulationStateChange: (active: boolean) => void;
}) {
  const [franchise, setFranchise] =
    useState<FranchiseSave | null>(null);

  const [advancing, setAdvancing] = useState(false);
  const [advanceDays, setAdvanceDays] = useState(1);
  const [advanceProgress, setAdvanceProgress] = useState(0);
  const [advanceMessage, setAdvanceMessage] = useState("");
  const [advanceBlocked, setAdvanceBlocked] = useState(false);

  const processingRef = useRef(false);
  const requestRef = useRef(0);

  const refreshFranchise = useCallback(async () => {
    const request = ++requestRef.current;

    try {
      const saved = await getFranchise(franchiseId);

      if (request === requestRef.current) {
        setFranchise(saved ?? null);
      }
    } catch {
      if (request === requestRef.current) {
        setFranchise(null);
      }
    }
  }, [franchiseId]);

  useEffect(() => {
    function handleUpdate(event: Event) {
      const detail = (
        event as CustomEvent<{
          franchiseId: string;
        }>
      ).detail;

      if (
        detail?.franchiseId === franchiseId &&
        !processingRef.current
      ) {
        void refreshFranchise();
      }
    }

    window.addEventListener(
      GM_FRANCHISE_UPDATED_EVENT,
      handleUpdate
    );

    window.addEventListener(
      "focus",
      refreshFranchise
    );

    void refreshFranchise();

    return () => {
      requestRef.current++;

      window.removeEventListener(
        GM_FRANCHISE_UPDATED_EVENT,
        handleUpdate
      );

      window.removeEventListener(
        "focus",
        refreshFranchise
      );
    };
  }, [franchiseId, refreshFranchise]);

  async function handleAdvanceDay() {
    if (
      !franchise?.universe ||
      advancing ||
      processingRef.current
    ) return;

    const requestedDays = advanceDays;

    if (![1, 3, 7, 14].includes(requestedDays)) return;

    processingRef.current = true;
    onSimulationStateChange(true);
    setAdvancing(true);
    setAdvanceMessage("");
    setAdvanceBlocked(false);
    setAdvanceProgress(0);

    let currentFranchise = franchise;
    let completedDays = 0;
    let totalTransactions = 0;
    let totalTrades = 0;
    let totalSignings = 0;

    function summary(): string {
      return (
        "Advanced " + completedDays +
        (completedDays === 1 ? " day" : " days") +
        " to " + currentFranchise.currentDate + ". " +
        totalTransactions + " transactions processed. " +
        totalTrades + " trades completed. " +
        totalSignings + " free agent signings completed."
      );
    }

    try {
      const latest = await getFranchise(franchiseId);

      if (!latest?.universe) {
        throw new Error(
          "Franchise universe is unavailable."
        );
      }

      currentFranchise = latest;

      for (let day = 0; day < requestedDays; day++) {
        // Allow pending browser rendering before starting another day.
        await new Promise<void>(resolve => setTimeout(resolve, 0));

        const inputs = await loadFranchiseDayInputs(
          currentFranchise
        );

        const result = await advanceFranchiseDay(
          currentFranchise.id,
          inputs,
          currentFranchise.revision ?? 0
        );

        currentFranchise = result.franchise;
        setFranchise(currentFranchise);

        totalTransactions += result.processing.transactionsCreated;
        totalTrades += result.processing.tradesCompleted;
        totalSignings += result.processing.freeAgentSignings;

        if (!result.processing.advanced) {
          setAdvanceBlocked(true);

          setAdvanceMessage(
            summary() + " Advancement stopped: " +
            (
              result.processing.reason ??
              "Calendar advancement requires attention."
            )
          );

          return;
        }

        completedDays++;
        setAdvanceProgress(completedDays);

        setAdvanceMessage(summary());
      }

      setAdvanceMessage(summary());
    } catch (err: unknown) {
      setAdvanceBlocked(true);

      setAdvanceMessage(
        summary() + " Advancement stopped: " +
        (
          err instanceof Error
            ? err.message
            : "Unable to advance franchise date."
        )
      );
    } finally {
      processingRef.current = false;
      onSimulationStateChange(false);
      setAdvancing(false);
      void refreshFranchise();
    }
  }


  return (
    <section className="gm-global-calendar">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="gm-section-heading">
                    Simulation Controls
                  </h2>
                  <p className="mt-2 text-sm text-slate-400">
                    Advance your franchise calendar.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <select
                    aria-label="Number of days to advance"
                    value={advanceDays}
                    disabled={advancing || !franchise?.universe}
                    onChange={event =>
                      setAdvanceDays(Number(event.target.value))
                    }
                    className="gm-game-input"
                  >
                    {[1, 3, 7, 14].map(days => (
                      <option key={days} value={days}>
                        {days} {days === 1 ? "Day" : "Days"}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={handleAdvanceDay}
                    disabled={advancing || !franchise?.universe}
                    className="gm-button gm-button-primary"
                  >
                    {advancing
                      ? "Processing..."
                      : advanceDays === 1
                        ? "Advance Day"
                        : "Advance " + advanceDays + " Days"}
                  </button>
                </div>
              </div>

              {advancing && (
                <div className="mt-5">
                  <div className="mb-2 flex justify-between text-sm text-slate-300">
                    <span>Processing franchise calendar</span>
                    <span>
                      {advanceProgress}/{advanceDays} days
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-label="Calendar advancement progress"
                    aria-valuemin={0}
                    aria-valuemax={advanceDays}
                    aria-valuenow={advanceProgress}
                    className="h-2 overflow-hidden rounded-full bg-slate-700"
                  >
                    <div
                      className="h-full rounded-full bg-green-500 transition-all"
                      style={{
                        width:
                          (advanceProgress / advanceDays) * 100 + "%",
                      }}
                    />
                  </div>

                  <p className="mt-2 text-xs text-slate-400">
                    Advancement stops automatically when
                    a transaction or calendar blocker requires attention.
                  </p>
                </div>
              )}

              {advanceMessage && (
                <div
                  role="status"
                  className={
                    "mt-4 rounded-lg border p-4 text-sm " +
                    (advanceBlocked
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                      : "border-green-500/30 bg-green-500/10 text-green-300")
                  }
                >
                  {advanceMessage}
                </div>
              )}
            </section>
  );
}
