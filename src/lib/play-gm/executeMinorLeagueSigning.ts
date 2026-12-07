import type { GMUniverse } from "./universeTypes";

import type {
  GMMinorLeagueContractOffer,
} from "./minorLeagueContractTypes";

import {
  evaluateMinorLeagueContractDecision,
} from "./evaluateMinorLeagueContractDecision";

import type {
  GMMinorLeagueDecisionContext,
} from "./evaluateMinorLeagueContractDecision";

import {
  validateUniverseRosters,
} from "./validateUniverseRosters";

export function executeMinorLeagueSigning(
  universe: GMUniverse,
  offer: GMMinorLeagueContractOffer,
  context: GMMinorLeagueDecisionContext
): GMUniverse {
  const decision = evaluateMinorLeagueContractDecision(
    universe,
    offer,
    context
  );

  if (decision.decision !== "accept") {
    throw new Error(
      "Minor league contract has not been accepted."
    );
  }

  const updated = structuredClone(universe);

  const player = updated.players.find(
    entry => entry.id === offer.playerId
  )!;

  const team = updated.teams.find(
    entry => entry.id === offer.teamId
  )!;

  player.organizationId = team.id;
  player.rosterStatus = "minor-league";
  player.onFortyMan = false;
  player.onActiveRoster = false;
  player.salaryMillions = null;
  player.salaryType = "unknown";
  player.contractStatus = "Minor League Contract";

  delete player.contractTerms;
  delete player.contractOption;

  player.minorLeagueContract = {
    modelVersion: 1,
    teamId: team.id,
    signedDate: updated.currentDate,
    startSeason: updated.season,
    endSeason: updated.season,
    minorLeagueSalaryMillions:
      offer.minorLeagueSalaryMillions,
    majorLeagueSalaryMillions:
      offer.majorLeagueSalaryMillions,
    nonRosterInvitation:
      offer.nonRosterInvitation,
    status: "active",
  };

  team.playerIds.push(player.id);

  if (updated.freeAgentCandidates) {
    updated.freeAgentCandidates =
      updated.freeAgentCandidates.filter(
        candidate => candidate.playerId !== player.id
      );
  }

  if (updated.contractOffers) {
    updated.contractOffers =
      updated.contractOffers.filter(
        existingOffer =>
          existingOffer.playerId !== player.id
      );
  }

  const transactionId = [
    "minor-league-signing",
    updated.currentDate,
    team.id,
    player.id,
    updated.transactions.length,
  ].join("-");

  updated.transactions.push({
    id: transactionId,
    date: updated.currentDate,
    type: "signing",
    teamIds: [team.id],
    playerIds: [player.id],
    description:
      team.name + " signed " + player.name +
      " to a minor league contract." +
      (offer.nonRosterInvitation
        ? " Includes a non-roster spring training invitation."
        : ""),
  });

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  return updated;
}
