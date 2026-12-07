import type {
  GMUniverse,
} from "./universeTypes";

export const BONUS_POOL_ROUNDS = 10;

export const LATE_ROUND_BONUS_THRESHOLD_MILLIONS =
  0.15;

const SLOT_ANCHORS = [
  { pick: 1, value: 11 },
  { pick: 5, value: 8 },
  { pick: 10, value: 6 },
  { pick: 20, value: 4.2 },
  { pick: 30, value: 3 },
  { pick: 50, value: 1.8 },
  { pick: 75, value: 1.1 },
  { pick: 100, value: 0.75 },
  { pick: 150, value: 0.45 },
  { pick: 200, value: 0.3 },
  { pick: 250, value: 0.2 },
  { pick: 300, value: 0.17 },
];

function roundMillions(value: number): number {
  return Math.round(value * 1000000) / 1000000;
}

export function calculateSimulatedDraftSlotValue(
  overallPick: number,
  round: number
): number | null {
  if (
    !Number.isSafeInteger(overallPick) ||
    overallPick < 1 ||
    overallPick > 600 ||
    !Number.isSafeInteger(round) ||
    round < 1 ||
    round > 20 ||
    Math.ceil(overallPick / 30) !== round
  ) {
    throw new Error("Invalid standard draft selection.");
  }

  if (round > BONUS_POOL_ROUNDS) {
    return null;
  }

  for (
    let index = 1;
    index < SLOT_ANCHORS.length;
    index++
  ) {
    const lower = SLOT_ANCHORS[index - 1];
    const upper = SLOT_ANCHORS[index];

    if (overallPick <= upper.pick) {
      const fraction =
        (overallPick - lower.pick) /
        (upper.pick - lower.pick);

      return roundMillions(
        lower.value +
        (upper.value - lower.value) * fraction
      );
    }
  }

  throw new Error("Draft slot value unavailable.");
}

export function calculateDraftBonusPoolCharge(
  round: number,
  signingBonusMillions: number
): number {
  if (
    !Number.isSafeInteger(round) ||
    round < 1 ||
    round > 20
  ) {
    throw new Error("Invalid draft round.");
  }

  if (
    !Number.isFinite(signingBonusMillions) ||
    signingBonusMillions < 0
  ) {
    throw new Error("Invalid draft signing bonus.");
  }

  return roundMillions(
    round <= BONUS_POOL_ROUNDS
      ? signingBonusMillions
      : Math.max(
          0,
          signingBonusMillions -
          LATE_ROUND_BONUS_THRESHOLD_MILLIONS
        )
  );
}

export function initializeDraftBonusPools(
  universe: GMUniverse
): GMUniverse {
  const draft = universe.amateurDraft;

  if (!draft || draft.season !== universe.season) {
    throw new Error("Current amateur draft unavailable.");
  }

  if (draft.bonusPoolSource !== undefined) {
    return universe;
  }

  if (
    draft.status !== "scheduled" &&
    draft.status !== "scouting"
  ) {
    throw new Error(
      "Bonus pools must be allocated before selections."
    );
  }

  if (
    draft.draftStartDate !== null &&
    universe.currentDate >= draft.draftStartDate
  ) {
    throw new Error("Bonus pool allocation deadline passed.");
  }

  if (draft.draftOrderSource !== "simulated") {
    throw new Error(
      "Simulated slot allocation requires standard simulated order."
    );
  }

  if (
    draft.picks.length !== 600 ||
    new Set(
      draft.picks.map(pick => pick.id)
    ).size !== 600 ||
    new Set(
      draft.picks.map(pick => pick.overallPick)
    ).size !== 600
  ) {
    throw new Error("Complete standard draft order required.");
  }

  const teamIds = new Set(
    universe.teams.map(team => team.id)
  );

  if (
    universe.teams.length !== 30 ||
    teamIds.size !== 30 ||
    draft.bonusPools.length !== 30 ||
    new Set(
      draft.bonusPools.map(pool => pool.teamId)
    ).size !== 30 ||
    draft.bonusPools.some(
      pool =>
        !teamIds.has(pool.teamId) ||
        pool.allocatedMillions !== null ||
        pool.committedMillions !== 0 ||
        pool.spentMillions !== 0
    )
  ) {
    throw new Error("Invalid initial draft bonus pools.");
  }

  if (draft.signings.length > 0) {
    throw new Error("Existing draft signing activity.");
  }

  const allocations = new Map<number, number>();

  const picks = draft.picks.map(pick => {
    if (
      pick.season !== draft.season ||
      pick.status !== "pending" ||
      pick.prospectId !== null ||
      pick.selectionDate !== null ||
      pick.slotValueMillions !== null ||
      !teamIds.has(pick.selectingTeamId) ||
      !teamIds.has(pick.originalTeamId)
    ) {
      throw new Error("Invalid draft pick allocation.");
    }

    const slotValueMillions =
      calculateSimulatedDraftSlotValue(
        pick.overallPick,
        pick.round
      );

    if (slotValueMillions !== null) {
      allocations.set(
        pick.selectingTeamId,
        roundMillions(
          (allocations.get(
            pick.selectingTeamId
          ) ?? 0) + slotValueMillions
        )
      );
    }

    return {
      ...pick,
      slotValueMillions,
    };
  });

  const bonusPools = draft.bonusPools.map(pool => ({
    ...pool,
    allocatedMillions:
      allocations.get(pool.teamId) ?? 0,
  }));

  return {
    ...universe,
    amateurDraft: {
      ...draft,
      picks,
      bonusPools,
      bonusPoolSource: "simulated",
    },
  };
}
