"use client";

import {
  useEffect,
  useCallback,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";

import { usePathname } from "next/navigation";
import GameNavigation from "./GameNavigation";
import GameFranchiseInformation from "./GameFranchiseInformation";
import GameSimulationControls from "./GameSimulationControls";

import * as storage from "@/lib/play-gm/franchiseStorage";

import {
  getGameTeamBranding,
  getGameTeamCSSVariables,
} from "@/lib/play-gm/gameTeamBranding";

type FranchiseTheme = {
  franchiseId: string;
  teamId: number;
};

export default function PlayGMGameShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();

  const [simulationActive, setSimulationActive] =
    useState(false);

  const [contentRevision, setContentRevision] =
    useState(0);

  const handleSimulationStateChange = useCallback(
    (active: boolean) => {
      setSimulationActive(active);

      if (!active) {
        setContentRevision(previous => previous + 1);
      }
    },
    []
  );

  useEffect(() => {
    if (!simulationActive) return;

    function preventExit(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", preventExit);

    return () => {
      window.removeEventListener(
        "beforeunload",
        preventExit
      );
    };
  }, [simulationActive]);


  const franchiseMatch = pathname.match(
    /^\/play-gm\/franchise\/([^/]+)/
  );

  const franchiseId =
    franchiseMatch?.[1] ?? null;

  const [theme, setTheme] =
    useState<FranchiseTheme | null>(null);

  useEffect(() => {
    document.body.classList.add("play-gm-active");

    return () => {
      document.body.classList.remove("play-gm-active");
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!franchiseId) {
      setTheme(null);
      return;
    }

    const requestedId = franchiseId;

    async function loadTheme() {
      try {
        const franchise =
          await storage.getFranchise(requestedId);

        if (cancelled) return;

        setTheme(
          franchise
            ? {
                franchiseId: requestedId,
                teamId: franchise.teamId,
              }
            : null
        );
      } catch {
        if (!cancelled) {
          setTheme(null);
        }
      }
    }

    void loadTheme();

    return () => {
      cancelled = true;
    };
  }, [franchiseId]);

  const teamId =
    theme && theme.franchiseId === franchiseId
      ? theme.teamId
      : 0;

  const branding = getGameTeamBranding(teamId);

  const variables =
    getGameTeamCSSVariables(teamId) as CSSProperties;

  return (
    <div
      className="play-gm-game"
      style={variables}
      data-gm-team={branding?.abbreviation ?? "neutral"}
      data-gm-team-id={branding?.teamId ?? undefined}
      data-gm-franchise={franchiseId ?? undefined}
    >
      <div className="gm-global-interface">
<div inert={simulationActive}>
      {franchiseId && (
        <GameNavigation
          franchiseId={franchiseId}
          teamId={teamId}
          pathname={pathname}
        />
      )}
      </div>

      {franchiseId && (
        <GameFranchiseInformation
          key={`information:${franchiseId}`}
          franchiseId={franchiseId}
        />
      )}

      {franchiseId && (
        <GameSimulationControls
          key={`simulation:${franchiseId}`}
          franchiseId={franchiseId}
          onSimulationStateChange={handleSimulationStateChange}
        />
      )}
      </div>

      {simulationActive && (
        <div
          className="gm-simulation-lock-notice"
          role="status"
        >
          Simulation in progress. Management actions
          will resume when processing finishes.
        </div>
      )}

      <div
        className={
          "gm-screen" +
          (simulationActive
            ? " gm-simulation-locked"
            : "")
        }
        inert={simulationActive}
        aria-busy={simulationActive}
      >
        <div key={`${franchiseId ?? "menu"}:${contentRevision}`}>
          {children}
        </div>
      </div>
    </div>
  );
}
