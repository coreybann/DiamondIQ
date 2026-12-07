import {
  runAIAmateurScouting,
} from "./runAIAmateurScouting";

import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import { getArchivedDraftOrderTeams } from "./getArchivedDraftOrderTeams";
import type {
  GMUniverse,
} from "./universeTypes";

import {
  createSimulatedDraftCalendar,
  synchronizeAmateurDraftCalendar,
} from "./amateurDraftCalendar";

import {
  generateAmateurDraftClass,
} from "./generateAmateurDraftClass";

import {
  initializeDraftOrder,
} from "./initializeDraftOrder";

import {
  initializeDraftBonusPools,
} from "./initializeDraftBonusPools";

import {
  advanceAmateurDraft,
} from "./advanceAmateurDraft";

import {
  getCurrentDraftPick,
} from "./validateDraftSelection";

import {
  runAIDraftSignings,
  resolveDraftSigningDeadline,
} from "./resolveDraftSignings";

import {
  createSimulationRandom,
} from "./simulationRandom";

export function isDraftBlockingCalendar(
  universe: GMUniverse
): boolean {
  return (
    universe.amateurDraft?.status === "in-progress" &&
    universe.amateurDraft.picks.some(
      pick => pick.status === "pending"
    )
  );
}

export function integrateFranchiseDraft(
  universe: GMUniverse,
  humanTeamId: number,
  franchiseSeed: string
) {
  if (
    !universe.teams.some(
      team => team.id === humanTeamId
    )
  ) {
    throw new Error("Unknown human organization.");
  }

  if (!franchiseSeed.trim()) {
    throw new Error("Missing franchise draft seed.");
  }

  const calendar =
    createSimulatedDraftCalendar(universe.season);

  let current = universe;

  let aiSelections = 0;
  let aiSignings = 0;
  let unsigned = 0;

  const finish = () => ({
    universe: current,
    aiSelections,
    aiSignings,
    unsigned,
    awaitingHuman:
      getCurrentDraftPick(current)?.selectingTeamId ===
        humanTeamId &&
      isManagementActionAuthorized(
        current,
        humanTeamId,
        humanTeamId,
        "amateurDraft",
        "human"
      ),
    calendarBlocked:
      isDraftBlockingCalendar(current),
  });

  if (
    current.amateurDraft?.status === "completed"
  ) {
    return finish();
  }

  if (
    current.currentDate <
    calendar.scoutingStartDate
  ) {
    return finish();
  }

  if (
    !current.amateurDraft?.prospects.length ||
    !current.amateurDraft?.picks.length ||
    current.amateurDraft.bonusPoolSource === undefined
  ) {
    if (
      current.currentDate >= calendar.draftStartDate
    ) {
      throw new Error(
        "Draft preparation must occur before draft day."
      );
    }

    current = generateAmateurDraftClass(
      current,
      franchiseSeed
    );

    // Provisional simulated prior-season standings.
    // Replace with authoritative historical or archived
    // franchise standings during season rollover.
    const random = createSimulationRandom(
      JSON.stringify([
        franchiseSeed,
        "draft-order-fallback",
        current.season - 1,
      ])
    );

    const standings = [...current.teams]
      .sort((a, b) => a.id - b.id)
      .map(team => ({
        teamId: team.id,
        wins: 55 + Math.floor(random() * 51),
      }))
      .sort(
        (a, b) =>
          a.wins - b.wins ||
          a.teamId - b.teamId
      )
      .map((team, index) => ({
        ...team,
        losses: 162 - team.wins,
        madePostseason: index >= 18,
        lotteryRestricted: false,
      }));

    current = initializeDraftOrder(current, (getArchivedDraftOrderTeams(current) ?? (standings)), franchiseSeed);

    current = initializeDraftBonusPools(
      current
    );
  }

  if (
    current.amateurDraft?.status === "signing-period" &&
    current.currentDate > calendar.signingDeadline
  ) {
    const resolved =
      resolveDraftSigningDeadline(current);

    current = resolved.universe;
    unsigned = resolved.unsigned;

    return finish();
  }

  current = synchronizeAmateurDraftCalendar(
    current,
    calendar
  );

  if (current.amateurDraft?.status === "scouting") {
    current = runAIAmateurScouting(
      current,
      humanTeamId,
      franchiseSeed
    ).universe;
  }

  if (
    current.amateurDraft?.status === "in-progress"
  ) {
    const progression = advanceAmateurDraft(
      current,
      humanTeamId,
      franchiseSeed
    );

    current = progression.universe;
    aiSelections = progression.aiSelections;
  }

  if (
    current.amateurDraft?.status === "signing-period"
  ) {
    const signings = runAIDraftSignings(
      current,
      humanTeamId,
      franchiseSeed
    );

    current = signings.universe;
    aiSignings = signings.signed;
  }

  return finish();
}
