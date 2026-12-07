import {
  registerRuleFiveProfessionalSigning,
} from "./trackRuleFiveProfessionalService";

import type {
  GMUniverse,
  GMPlayer,
} from "./universeTypes";

import {
  evaluateInternationalSigningDecision,
} from "./evaluateInternationalSigningDecision";

import {
  evaluateInternationalSigningEligibility,
  calculateInternationalSigningAge,
} from "./evaluateInternationalSigningEligibility";

import {
  getInternationalBonusPoolCharge,
  getOrganizationInternationalBonusPool,
  validateInternationalBonusPool,
} from "./internationalBonusPools";

import {
  validateUniverseRosters,
} from "./validateUniverseRosters";

function roundMillions(value: number): number {
  return Math.round(value * 1000000) / 1000000;
}

export function validateInternationalOfferCommitments(
  universe: GMUniverse
): void {
  const state = universe.internationalFreeAgency;

  if (!state) {
    throw new Error("International signing period missing.");
  }

  if (
    new Set(state.offers.map(offer => offer.id)).size !==
    state.offers.length
  ) {
    throw new Error("Duplicate international offer IDs.");
  }

  for (const offer of state.offers) {
    if (
      !universe.teams.some(
        team => team.id === offer.teamId
      ) ||
      !state.prospects.some(
        prospect => prospect.id === offer.prospectId
      )
    ) {
      throw new Error("Invalid international offer reference.");
    }

    if (
      !Number.isFinite(offer.bonusMillions) ||
      offer.bonusMillions <= 0
    ) {
      throw new Error("Invalid international offer bonus.");
    }
  }

  for (const team of universe.teams) {
    const pool =
      getOrganizationInternationalBonusPool(
        universe,
        team.id
      );

    const expectedCommitment = roundMillions(
      state.offers
        .filter(
          offer =>
            offer.teamId === team.id &&
            offer.status === "pending"
        )
        .reduce(
          (sum, offer) =>
            sum + getInternationalBonusPoolCharge(
              offer.bonusMillions
            ),
          0
        )
    );

    if (
      roundMillions(pool.committedBonusMillions) !==
      expectedCommitment
    ) {
      throw new Error(
        "International offer commitments do not reconcile."
      );
    }
  }
}

export function executeInternationalSigning(
  universe: GMUniverse,
  prospectId: number,
  franchiseSeed: string
): GMUniverse {
  const decision =
    evaluateInternationalSigningDecision(
      universe,
      prospectId,
      franchiseSeed
    );

  if (decision.decision === "wait") {
    return universe;
  }

  validateInternationalOfferCommitments(universe);

  const updated = structuredClone(universe);
  const state = updated.internationalFreeAgency!;

  const rejectedIds = new Set(
    decision.rejectedOfferIds
  );

  for (const offer of state.offers) {
    if (!rejectedIds.has(offer.id)) {
      continue;
    }

    if (
      offer.status !== "pending" ||
      offer.prospectId !== prospectId
    ) {
      throw new Error("Invalid rejected signing offer.");
    }

    const pool =
      getOrganizationInternationalBonusPool(
        updated,
        offer.teamId
      );

    const charge =
      getInternationalBonusPoolCharge(
        offer.bonusMillions
      );

    if (pool.committedBonusMillions < charge) {
      throw new Error("Missing rejected offer commitment.");
    }

    pool.committedBonusMillions = roundMillions(
      pool.committedBonusMillions - charge
    );

    offer.status = "rejected";
    offer.decisionDate = updated.currentDate;

    validateInternationalBonusPool(pool);
  }

  if (decision.decision === "reject") {
    validateInternationalOfferCommitments(updated);
    return updated;
  }

  const offer = state.offers.find(
    entry => entry.id === decision.acceptedOfferId
  );

  if (
    !offer ||
    offer.status !== "pending" ||
    offer.prospectId !== prospectId
  ) {
    throw new Error("Accepted international offer missing.");
  }

  const eligibility =
    evaluateInternationalSigningEligibility(
      updated,
      offer.teamId,
      prospectId
    );

  if (!eligibility.eligible) {
    throw new Error(
      eligibility.reason ??
      "International signing is ineligible."
    );
  }

  const prospect = state.prospects.find(
    entry => entry.id === prospectId
  )!;

  const team = updated.teams.find(
    entry => entry.id === offer.teamId
  )!;

  const age = calculateInternationalSigningAge(
    prospect.birthDate,
    updated.currentDate
  );

  if (age === null || age < 16) {
    throw new Error("Invalid professional signing age.");
  }

  if (
    updated.players.some(
      player => player.id === prospectId
    ) ||
    updated.teams.some(
      entry => entry.playerIds.includes(prospectId)
    )
  ) {
    throw new Error("Professional player ID already exists.");
  }

  const signingId = [
    "international-signing",
    state.signingYear,
    prospectId,
  ].join("-");

  if (
    state.signings.some(
      signing => signing.id === signingId
    ) ||
    updated.transactions.some(
      transaction => transaction.id === signingId
    )
  ) {
    throw new Error("International signing already recorded.");
  }

  const pool =
    getOrganizationInternationalBonusPool(
      updated,
      offer.teamId
    );

  const charge =
    getInternationalBonusPoolCharge(
      offer.bonusMillions
    );

  if (pool.committedBonusMillions < charge) {
    throw new Error("Missing accepted offer commitment.");
  }

  if (
    !Number.isFinite(prospect.overallPotential) ||
    !Number.isFinite(prospect.currentAbility) ||
    prospect.overallPotential < 20 ||
    prospect.overallPotential > 80 ||
    prospect.currentAbility < 20 ||
    prospect.currentAbility > prospect.overallPotential
  ) {
    throw new Error("Invalid international prospect talent.");
  }

  const player: GMPlayer = {
    id: prospect.id,
    name: prospect.name,
    age,
    position: prospect.position,
    bats: prospect.bats,
    throws: prospect.throws,
    organizationId: team.id,
    rosterStatus: "minor-league",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "International amateur signing",
    prospectProjectionScore: prospect.overallPotential,
    prospectDevelopmentScore: prospect.currentAbility,
  };

  pool.committedBonusMillions = roundMillions(
    pool.committedBonusMillions - charge
  );

  pool.spentBonusMillions = roundMillions(
    pool.spentBonusMillions + charge
  );

  validateInternationalBonusPool(pool);

  offer.status = "accepted";
  offer.decisionDate = updated.currentDate;

  prospect.status = "signed";
  prospect.signingOrganizationId = team.id;

  updated.players.push(player);
  team.playerIds.push(player.id);

  state.signings.push({
    id: signingId,
    prospectId,
    playerId: player.id,
    teamId: team.id,
    offerId: offer.id,
    signingDate: updated.currentDate,
    bonusMillions: offer.bonusMillions,
  });

  updated.transactions.push({
    id: signingId,
    date: updated.currentDate,
    type: "signing",
    teamIds: [team.id],
    playerIds: [player.id],
    description:
      team.name + " signed international prospect " +
      player.name + " for $" +
      Math.round(
        offer.bonusMillions * 1000000
      ).toLocaleString("en-US") + ".",
  });

  const registered =
    registerRuleFiveProfessionalSigning(
      updated,
      player.id,
      updated.currentDate,
      age,
      "simulated"
    );

  validateInternationalOfferCommitments(registered);

  validateUniverseRosters(
    registered.teams,
    registered.players
  );

  return registered;
}
