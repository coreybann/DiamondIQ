import type { GMUniverse } from "./universeTypes";
import type { GMTradeProposal } from "./tradeTypes";
import type {
  GMTradePlayerValue,
} from "./evaluateTradePlayerValue";
import {
  evaluateTradePackage,
  type GMTradePackageEvaluation,
} from "./evaluateTradePackage";
import {
  evaluateTradeEligibility,
} from "./evaluateTradeEligibility";

export type GMTradeCounteroffer = {
  status: "accepted" | "counteroffer" | "rejected";
  proposal: GMTradeProposal | null;
  evaluation: GMTradePackageEvaluation;
  addedPlayerIds: number[];
  removedPlayerIds: number[];
  reason: string;
};

export function generateTradeCounteroffer(
  universe: GMUniverse,
  proposal: GMTradeProposal,
  respondingTeamId: number,
  valuations: ReadonlyMap<number, GMTradePlayerValue>
): GMTradeCounteroffer {
  const original = evaluateTradePackage(
    universe,
    proposal,
    respondingTeamId,
    valuations
  );

  const result: GMTradeCounteroffer = {
    status: "rejected",
    proposal: null,
    evaluation: original,
    addedPlayerIds: [],
    removedPlayerIds: [],
    reason: original.reason,
  };

  if (original.decision === "accept") {
    return {
      ...result,
      status: "accepted",
      proposal: structuredClone(proposal),
    };
  }

  if (
    !evaluateTradeEligibility(universe, proposal).eligible ||
    original.missingPlayerIds.length > 0
  ) {
    return result;
  }

  const isTeamA =
    respondingTeamId === proposal.teamAId;

  const incomingKey = isTeamA
    ? "teamBPlayerIds"
    : "teamAPlayerIds";

  const outgoingKey = isTeamA
    ? "teamAPlayerIds"
    : "teamBPlayerIds";

  const otherTeamId = isTeamA
    ? proposal.teamBId
    : proposal.teamAId;

  const incomingIds = proposal[incomingKey];
  const outgoingIds = proposal[outgoingKey];

  const maxAdditionalValue = Math.max(
    5,
    Math.abs(original.outgoingValue) * 0.35
  );

  type Candidate = {
    proposal: GMTradeProposal;
    evaluation: GMTradePackageEvaluation;
    addedPlayerIds: number[];
    removedPlayerIds: number[];
    adjustmentValue: number;
  };

  const candidates: Candidate[] = [];

  function consider(
    revised: GMTradeProposal,
    addedPlayerIds: number[],
    removedPlayerIds: number[],
    adjustmentValue: number
  ) {
    if (adjustmentValue > maxAdditionalValue) {
      return;
    }

    const evaluation = evaluateTradePackage(
      universe,
      revised,
      respondingTeamId,
      valuations
    );

    if (evaluation.decision !== "accept") {
      return;
    }

    candidates.push({
      proposal: revised,
      evaluation,
      addedPlayerIds,
      removedPlayerIds,
      adjustmentValue,
    });
  }

  // Request one additional player.
  for (const player of universe.players) {
    if (
      player.organizationId !== otherTeamId ||
      incomingIds.includes(player.id)
    ) {
      continue;
    }

    const value = valuations.get(player.id)?.tradeValue;

    if (
      value === undefined ||
      value === null ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      continue;
    }

    consider(
      {
        ...structuredClone(proposal),
        [incomingKey]: [...incomingIds, player.id],
      },
      [player.id],
      [],
      value
    );
  }

  // Offer one fewer player.
  if (outgoingIds.length > 1) {
    for (const playerId of outgoingIds) {
      const value = valuations.get(playerId)?.tradeValue;

      if (
        value === undefined ||
        value === null ||
        !Number.isFinite(value) ||
        value <= 0
      ) {
        continue;
      }

      consider(
        {
          ...structuredClone(proposal),
          [outgoingKey]: outgoingIds.filter(
            id => id !== playerId
          ),
        },
        [],
        [playerId],
        value
      );
    }
  }

  candidates.sort(
    (a, b) =>
      a.adjustmentValue - b.adjustmentValue ||
      a.evaluation.netValue - b.evaluation.netValue ||
      (a.addedPlayerIds[0] ?? a.removedPlayerIds[0]) -
      (b.addedPlayerIds[0] ?? b.removedPlayerIds[0])
  );

  const best = candidates[0];

  if (!best) {
    return {
      ...result,
      reason: "No reasonable counteroffer is available.",
    };
  }

  return {
    status: "counteroffer",
    proposal: best.proposal,
    evaluation: best.evaluation,
    addedPlayerIds: best.addedPlayerIds,
    removedPlayerIds: best.removedPlayerIds,
    reason: "The revised package meets organizational needs.",
  };
}
