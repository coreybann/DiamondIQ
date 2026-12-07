import type {
  GMUniverse,
  GMPlayer,
} from "./universeTypes";

import {
  GM_RULE_FIVE_DRAFT_RULES as RULES,
} from "./ruleFiveDraftTypes";

import {
  isRuleFiveProtectionPeriodOpen,
} from "./ruleFiveDraftCalendar";

import {
  buildRuleFiveOrganizationPool,
} from "./buildRuleFivePlayerPools";

import {
  validateUniverseRosters,
} from "./validateUniverseRosters";

export type GMAIRuleFiveProtection = {
  teamId: number;
  playerId: number;
  score: number;
};

export function scoreAIRuleFiveProtection(
  player: GMPlayer
): number {
  function grade(value: number | null): number {
    return value !== null &&
      Number.isFinite(value)
      ? Math.max(0, Math.min(100, value))
      : 0;
  }

  const projection =
    grade(player.prospectProjectionScore);

  const development =
    grade(player.prospectDevelopmentScore);

  if (projection === 0 && development === 0) {
    return 0;
  }

  const ageAdjustment =
    player.age !== null &&
    Number.isFinite(player.age)
      ? Math.max(
          -12,
          Math.min(8, (25 - player.age) * 2)
        )
      : 0;

  return Number(
    (
      projection * 0.65 +
      development * 0.35 +
      ageAdjustment
    ).toFixed(2)
  );
}

export function runAIRuleFiveProtection(
  universe: GMUniverse,
  humanTeamId: number,
  minimumScore: number = 55
): {
  universe: GMUniverse;
  protections: GMAIRuleFiveProtection[];
} {
  if (!universe.teams.some(
    team => team.id === humanTeamId
  )) {
    throw new Error("Human organization not found.");
  }

  if (
    !Number.isFinite(minimumScore) ||
    minimumScore < 0 ||
    minimumScore > 100
  ) {
    throw new Error("Invalid protection score threshold.");
  }

  const protections: GMAIRuleFiveProtection[] = [];

  if (
    !isRuleFiveProtectionPeriodOpen(universe) ||
    universe.currentDate !==
      universe.ruleFiveDraft!.protectionDeadline
  ) {
    return { universe, protections };
  }

  const updated = structuredClone(universe);

  for (const team of updated.teams) {
    if (team.id === humanTeamId) continue;

    let availableSlots =
      RULES.maximumFortyManRosterSize -
      updated.players.filter(
        player =>
          player.organizationId === team.id &&
          player.onFortyMan
      ).length;

    if (availableSlots <= 0) continue;

    const pool =
      buildRuleFiveOrganizationPool(
        updated,
        team.id
      );

    const candidates = pool.exposedPlayers
      .map(record => {
        const player = updated.players.find(
          entry => entry.id === record.playerId
        )!;

        return {
          player,
          score: scoreAIRuleFiveProtection(player),
        };
      })
      .filter(candidate =>
        candidate.player.rosterStatus === "minor-league" &&
        !candidate.player.onActiveRoster &&
        candidate.score > 0 &&
        candidate.score >= minimumScore
      )
      .sort((a, b) =>
        b.score - a.score ||
        a.player.id - b.player.id
      );

    for (const candidate of candidates) {
      if (availableSlots <= 0) break;

      const player = candidate.player;

      player.onFortyMan = true;
      player.onActiveRoster = false;
      player.rosterStatus = "40-man";

      protections.push({
        teamId: team.id,
        playerId: player.id,
        score: candidate.score,
      });

      updated.transactions.push({
        id: crypto.randomUUID(),
        date: updated.currentDate,
        type: "roster-move",
        teamIds: [team.id],
        playerIds: [player.id],
        description:
          team.name +
          " protected " +
          player.name +
          " from the Rule 5 Draft.",
      });

      availableSlots--;
    }
  }

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  return {
    universe: updated,
    protections,
  };
}
