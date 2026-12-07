import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMDraftSigningRecord,
} from "./amateurDraftTypes";

import {
  createSimulationRandom,
} from "./simulationRandom";

import {
  calculateDraftBonusPoolCharge,
  LATE_ROUND_BONUS_THRESHOLD_MILLIONS,
} from "./initializeDraftBonusPools";

function roundMillions(value: number): number {
  return Math.round(value * 1000000) / 1000000;
}

function getSigningContext(
  universe: GMUniverse,
  teamId: number,
  prospectId: string
) {
  const draft = universe.amateurDraft;

  if (!draft || draft.season !== universe.season) {
    throw new Error("Current amateur draft unavailable.");
  }

  if (draft.status !== "signing-period") {
    throw new Error("Draft signing period is not active.");
  }

  const date = universe.currentDate;

  const timestamp = Date.parse(
    date + "T00:00:00Z"
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== date ||
    draft.draftEndDate === null ||
    draft.signingDeadline === null ||
    date <= draft.draftEndDate ||
    date > draft.signingDeadline
  ) {
    throw new Error("Outside permitted signing period.");
  }

  if (!universe.teams.some(team => team.id === teamId)) {
    throw new Error("Unknown signing organization.");
  }

  const records = draft.signings.filter(
    item => item.prospectId === prospectId
  );

  if (records.length !== 1) {
    throw new Error("Invalid draft signing record.");
  }

  const signing = records[0];

  if (signing.teamId !== teamId) {
    throw new Error("Organization does not hold signing rights.");
  }

  if (
    signing.status !== "pending" &&
    signing.status !== "negotiating"
  ) {
    throw new Error("Draft signing already resolved.");
  }

  const picks = draft.picks.filter(
    item => item.id === signing.pickId
  );

  const prospects = draft.prospects.filter(
    item => item.id === prospectId
  );

  if (
    picks.length !== 1 ||
    prospects.length !== 1
  ) {
    throw new Error("Invalid draft signing references.");
  }

  const pick = picks[0];
  const prospect = prospects[0];

  if (
    pick.status !== "selected" ||
    pick.prospectId !== prospectId ||
    pick.selectingTeamId !== teamId ||
    prospect.status !== "drafted" ||
    prospect.draftedByTeamId !== teamId ||
    prospect.signedPlayerId !== null ||
    signing.playerId !== null ||
    signing.signedDate !== null
  ) {
    throw new Error("Inconsistent draft signing rights.");
  }

  const pools = draft.bonusPools.filter(
    item => item.teamId === teamId
  );

  if (
    pools.length !== 1 ||
    pools[0].allocatedMillions === null ||
    !Number.isFinite(pools[0].allocatedMillions) ||
    pools[0].allocatedMillions < 0 ||
    !Number.isFinite(pools[0].committedMillions) ||
    pools[0].committedMillions < 0 ||
    !Number.isFinite(pools[0].spentMillions) ||
    pools[0].spentMillions < 0
  ) {
    throw new Error("Invalid organization bonus pool.");
  }

  return {
    draft,
    signing,
    pick,
    prospect,
    pool: pools[0],
  };
}

export function calculateDraftSigningDemand(
  universe: GMUniverse,
  teamId: number,
  prospectId: string,
  franchiseSeed: string
): number {
  if (!franchiseSeed.trim()) {
    throw new Error("Missing signing negotiation seed.");
  }

  const {
    signing,
    pick,
    prospect,
  } = getSigningContext(
    universe,
    teamId,
    prospectId
  );

  if (signing.bonusDemandMillions !== undefined) {
    if (
      !Number.isFinite(signing.bonusDemandMillions) ||
      signing.bonusDemandMillions <= 0
    ) {
      throw new Error("Invalid stored signing demand.");
    }

    return signing.bonusDemandMillions;
  }

  const random = createSimulationRandom(
    JSON.stringify([
      franchiseSeed,
      "draft-signing-demand",
      universe.season,
      prospectId,
    ])
  );

  const base =
    pick.slotValueMillions ??
    LATE_ROUND_BONUS_THRESHOLD_MILLIONS;

  if (!Number.isFinite(base) || base <= 0) {
    throw new Error("Invalid signing bonus reference.");
  }

  const leverage =
    prospect.background === "high-school"
      ? 1.25
      : prospect.background === "junior-college"
        ? 1.05
        : prospect.age >= 23
          ? 0.75
          : 0.9;

  const variability = 0.85 + random() * 0.3;

  return roundMillions(
    Math.max(
      0.01,
      base * leverage * variability
    )
  );
}

export function negotiateDraftSigning(
  universe: GMUniverse,
  teamId: number,
  prospectId: string,
  offerMillions: number,
  franchiseSeed: string
) {
  if (
    !Number.isFinite(offerMillions) ||
    offerMillions <= 0 ||
    offerMillions !== roundMillions(offerMillions)
  ) {
    throw new Error("Invalid signing bonus offer.");
  }

  const {
    draft,
    signing,
    pick,
    pool,
  } = getSigningContext(
    universe,
    teamId,
    prospectId
  );

  if (signing.negotiationDecision === "accepted") {
    throw new Error("Signing agreement already accepted.");
  }

  if (
    signing.lastNegotiationDate !== undefined &&
    signing.lastNegotiationDate >= universe.currentDate
  ) {
    throw new Error(
      "Only one negotiation per prospect per day."
    );
  }

  const demand = calculateDraftSigningDemand(
    universe,
    teamId,
    prospectId,
    franchiseSeed
  );

  const poolCharge = calculateDraftBonusPoolCharge(
    pick.round,
    offerMillions
  );

  const availablePool = roundMillions(
    pool.allocatedMillions! -
    pool.committedMillions -
    pool.spentMillions
  );

  if (poolCharge > availablePool) {
    throw new Error("Signing offer exceeds available bonus pool.");
  }

  const ratio = offerMillions / demand;

  const decision =
    ratio >= 1
      ? "accepted"
      : ratio >= 0.8
        ? "countered"
        : "rejected";

  const updatedSigning: GMDraftSigningRecord = {
    ...signing,
    status: "negotiating",
    bonusDemandMillions: demand,
    latestOfferMillions: offerMillions,
    negotiationAttempts:
      (signing.negotiationAttempts ?? 0) + 1,
    lastNegotiationDate: universe.currentDate,
    negotiationDecision: decision,
    signingBonusMillions:
      decision === "accepted"
        ? offerMillions
        : null,
  };

  const bonusPools =
    decision === "accepted"
      ? draft.bonusPools.map(item =>
          item.teamId === teamId
            ? {
                ...item,
                committedMillions: roundMillions(
                  item.committedMillions + poolCharge
                ),
              }
            : item
        )
      : draft.bonusPools;

  return {
    universe: {
      ...universe,
      amateurDraft: {
        ...draft,
        signings: draft.signings.map(item =>
          item.prospectId === prospectId
            ? updatedSigning
            : item
        ),
        bonusPools,
      },
    } as GMUniverse,
    signing: updatedSigning,
    decision,
    demandMillions: demand,
    poolChargeMillions: poolCharge,
    counterofferMillions:
      decision === "countered"
        ? demand
        : null,
  };
}
