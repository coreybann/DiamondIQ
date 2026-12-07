import type { GMUniverse } from "./universeTypes";

import type {
  GMTradeProposal,
  GMTradeNegotiation,
} from "./tradeTypes";

import type {
  GMTradePlayerValue,
} from "./evaluateTradePlayerValue";

import {
  evaluateTradeEligibility,
} from "./evaluateTradeEligibility";

import {
  generateTradeCounteroffer,
} from "./generateTradeCounteroffer";

import { executeTrade } from "./executeTrade";

export function submitTradeProposal(
  universe: GMUniverse,
  humanTeamId: number,
  proposal: GMTradeProposal,
  valuations: ReadonlyMap<number, GMTradePlayerValue>
): GMUniverse {
  if (
    humanTeamId !== proposal.teamAId &&
    humanTeamId !== proposal.teamBId
  ) {
    throw new Error("Human team must participate in the trade.");
  }

  const eligibility = evaluateTradeEligibility(
    universe,
    proposal
  );

  if (!eligibility.eligible) {
    throw new Error(eligibility.reasons.join(" "));
  }

  const aiTeamId =
    humanTeamId === proposal.teamAId
      ? proposal.teamBId
      : proposal.teamAId;

  const existing = universe.tradeNegotiations ?? [];

  if (existing.some(n =>
    n.humanTeamId === humanTeamId &&
    n.aiTeamId === aiTeamId &&
    ["accepted", "counteroffer"].includes(n.status)
  )) {
    throw new Error(
      "An active negotiation already exists with this team."
    );
  }

  const response = generateTradeCounteroffer(
    universe,
    proposal,
    aiTeamId,
    valuations
  );

  const negotiation: GMTradeNegotiation = {
    id: crypto.randomUUID(),
    humanTeamId,
    aiTeamId,
    createdDate: universe.currentDate,
    updatedDate: universe.currentDate,
    status: response.status,
    originalProposal: structuredClone(proposal),
    currentProposal: structuredClone(
      response.proposal ?? proposal
    ),
    reason: response.reason,
  };

  return {
    ...universe,
    tradeNegotiations: [
      ...existing,
      negotiation,
    ],
  };
}

function getActiveNegotiation(
  universe: GMUniverse,
  humanTeamId: number,
  negotiationId: string
): GMTradeNegotiation {
  const matches = (universe.tradeNegotiations ?? [])
    .filter(n => n.id === negotiationId);

  if (matches.length !== 1) {
    throw new Error("Trade negotiation not found.");
  }

  const negotiation = matches[0];

  if (negotiation.humanTeamId !== humanTeamId) {
    throw new Error("Unauthorized trade negotiation.");
  }

  if (
    negotiation.status !== "accepted" &&
    negotiation.status !== "counteroffer"
  ) {
    throw new Error("Trade negotiation is no longer active.");
  }

  return negotiation;
}

export function acceptTradeNegotiation(
  universe: GMUniverse,
  humanTeamId: number,
  negotiationId: string
): GMUniverse {
  const negotiation = getActiveNegotiation(
    universe,
    humanTeamId,
    negotiationId
  );

  if (negotiation.updatedDate !== universe.currentDate) {
    throw new Error(
      "Trade offer has expired. Submit a new proposal."
    );
  }

  const updated = executeTrade(
    universe,
    negotiation.currentProposal
  );

  const transaction =
    updated.transactions[updated.transactions.length - 1];

  return {
    ...updated,
    tradeNegotiations:
      (updated.tradeNegotiations ?? []).map(n => {
        if (n.id === negotiationId) {
          return {
            ...n,
            status: "completed" as const,
            updatedDate: universe.currentDate,
            completedTransactionId: transaction.id,
          };
        }

        if (
          ["accepted", "counteroffer"].includes(n.status) &&
          [
            ...n.currentProposal.teamAPlayerIds,
            ...n.currentProposal.teamBPlayerIds,
          ].some(id => transaction.playerIds.includes(id))
        ) {
          return {
            ...n,
            status: "withdrawn" as const,
            updatedDate: universe.currentDate,
            reason: "A player involved in the offer was traded.",
          };
        }

        return n;
      }),
  };
}

export function withdrawTradeNegotiation(
  universe: GMUniverse,
  humanTeamId: number,
  negotiationId: string
): GMUniverse {
  getActiveNegotiation(
    universe,
    humanTeamId,
    negotiationId
  );

  return {
    ...universe,
    tradeNegotiations:
      (universe.tradeNegotiations ?? []).map(n =>
        n.id === negotiationId
          ? {
              ...n,
              status: "withdrawn" as const,
              updatedDate: universe.currentDate,
              reason: "Trade proposal withdrawn by the human GM.",
            }
          : n
      ),
  };
}

export function reviseTradeNegotiation(
  universe: GMUniverse,
  humanTeamId: number,
  negotiationId: string,
  proposal: GMTradeProposal,
  valuations: ReadonlyMap<number, GMTradePlayerValue>
): GMUniverse {
  const existing = getActiveNegotiation(
    universe,
    humanTeamId,
    negotiationId
  );

  const teams = [
    proposal.teamAId,
    proposal.teamBId,
  ];

  if (
    !teams.includes(existing.humanTeamId) ||
    !teams.includes(existing.aiTeamId)
  ) {
    throw new Error("Negotiating organizations cannot change.");
  }

  const withdrawn = withdrawTradeNegotiation(
    universe,
    humanTeamId,
    negotiationId
  );

  return submitTradeProposal(
    withdrawn,
    humanTeamId,
    proposal,
    valuations
  );
}
