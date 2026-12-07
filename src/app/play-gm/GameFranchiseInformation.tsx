"use client";

import { useEffect, useState } from "react";

import {
  CalendarDays,
  Trophy,
  Wallet,
  Users,
  ShieldCheck,
} from "lucide-react";

import {
  getFranchise,
  GM_FRANCHISE_UPDATED_EVENT,
  type FranchiseSave,
} from "@/lib/play-gm/franchiseStorage";

function money(value: number | undefined) {
  return typeof value === "number" &&
    Number.isFinite(value)
    ? "$" + value.toFixed(2) + "M"
    : "Unavailable";
}

export default function GameFranchiseInformation({
  franchiseId,
}: {
  franchiseId: string;
}) {
  const [franchise, setFranchise] =
    useState<FranchiseSave | null>(null);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let requestVersion = 0;

    setFranchise(null);
    setLoading(true);

    async function refresh() {
      const version = ++requestVersion;

      try {
        const saved = await getFranchise(franchiseId);

        if (
          cancelled ||
          version !== requestVersion
        ) return;

        setFranchise(saved ?? null);
      } catch {
        if (
          !cancelled &&
          version === requestVersion
        ) {
          setFranchise(null);
        }
      } finally {
        if (
          !cancelled &&
          version === requestVersion
        ) {
          setLoading(false);
        }
      }
    }

    function handleUpdate(event: Event) {
      const detail = (
        event as CustomEvent<{
          franchiseId: string;
        }>
      ).detail;

      if (detail?.franchiseId === franchiseId) {
        void refresh();
      }
    }

    function handleFocus() {
      void refresh();
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }

    window.addEventListener(
      GM_FRANCHISE_UPDATED_EVENT,
      handleUpdate
    );

    window.addEventListener("focus", handleFocus);

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    void refresh();

    return () => {
      cancelled = true;

      window.removeEventListener(
        GM_FRANCHISE_UPDATED_EVENT,
        handleUpdate
      );

      window.removeEventListener(
        "focus",
        handleFocus
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };
  }, [franchiseId]);

  const current =
    franchise?.id === franchiseId
      ? franchise
      : null;

  if (!current) {
    return (
      <div className="gm-franchise-information">
        <div className="gm-info-unavailable" role="status">
          {loading
            ? "Loading franchise information..."
            : "Franchise information unavailable."}
        </div>
      </div>
    );
  }

  const universe = current.universe;

  const team = universe?.teams.find(
    item => item.id === current.teamId
  );

  const fortyManCount = universe?.players.filter(
    player =>
      player.organizationId === current.teamId &&
      player.onFortyMan
  ).length;

  const budget =
    team?.ownershipBudget?.targetPayrollMillions
    ?? team?.payrollBudgetMillions;

  const items = [
    {
      label: "Game Date",
      value: current.currentDate,
      icon: CalendarDays,
    },
    {
      label: "Season",
      value: String(current.currentSeason),
      icon: Trophy,
    },
    {
      label: "Phase",
      value: current.phase.replaceAll("-", " "),
      icon: ShieldCheck,
    },
    {
      label: team?.payrollKnown
        ? "Payroll"
        : "Partial Payroll",
      value: money(team?.payrollMillions),
      icon: Wallet,
    },
    {
      label: "Target Budget",
      value: money(budget),
      icon: Wallet,
    },
    {
      label: "40-Man Roster",
      value: fortyManCount === undefined
        ? "Unavailable"
        : `${fortyManCount}/40`,
      icon: Users,
    },
  ];

  return (
    <section
      className="gm-franchise-information"
      aria-label="Current franchise information"
    >
      <div className="gm-franchise-information-inner">
        {items.map(item => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="gm-info-item"
            >
              <Icon
                size={16}
                aria-hidden="true"
              />

              <div>
                <span className="gm-info-label">
                  {item.label}
                </span>

                <strong className="gm-info-value">
                  {item.value}
                </strong>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
