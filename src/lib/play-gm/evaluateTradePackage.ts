import type {
  GMTradeEvaluationIndex,
} from "./tradeEvaluationIndex";

import type {
  GMTradeEligibility,
} from "./tradeTypes";

import type {
  GMUniverse,
  GMPlayer,
} from "./universeTypes";

import type { GMTradeProposal } from "./tradeTypes";

import type {
  GMTradePlayerValue,
} from "./evaluateTradePlayerValue";

import {
  evaluateTradeEligibility,
} from "./evaluateTradeEligibility";

export type GMTradePackageEvaluation = {
  teamId: number;
  decision: "accept" | "reject" | "negotiate";
  incomingValue: number;
  outgoingValue: number;
  positionalAdjustment: number;
  payrollChangeMillions: number | null;
  netValue: number;
  missingPlayerIds: number[];
  reason: string;
};

export function evaluateTradePackage(
  universe: GMUniverse,
  proposal: GMTradeProposal,
  teamId: number,
  valuations: ReadonlyMap<number, GMTradePlayerValue>,
  index?: GMTradeEvaluationIndex,
  precheckedEligibility?: GMTradeEligibility
): GMTradePackageEvaluation {
  if (
    teamId !== proposal.teamAId &&
    teamId !== proposal.teamBId
  ) {
    throw new Error("Team is not involved in this trade.");
  }

  const result: GMTradePackageEvaluation = {
    teamId,
    decision: "reject",
    incomingValue: 0,
    outgoingValue: 0,
    positionalAdjustment: 0,
    payrollChangeMillions: null,
    netValue: 0,
    missingPlayerIds: [],
    reason: "",
  };

  const eligibility = precheckedEligibility ??
    evaluateTradeEligibility(
      universe,
      proposal,
      index
    );

  if (!eligibility.eligible) {
    return {
      ...result,
      reason: eligibility.reasons.join(" "),
    };
  }

  const isTeamA = teamId === proposal.teamAId;

  const incomingIds = isTeamA
    ? proposal.teamBPlayerIds
    : proposal.teamAPlayerIds;

  const outgoingIds = isTeamA
    ? proposal.teamAPlayerIds
    : proposal.teamBPlayerIds;

  const allIds = [...incomingIds, ...outgoingIds];

  result.missingPlayerIds = allIds.filter(id => {
    const value = valuations.get(id);

    return (
      !value ||
      value.playerId !== id ||
      value.tradeValue === null ||
      !Number.isFinite(value.tradeValue)
    );
  });

  if (result.missingPlayerIds.length > 0) {
    return {
      ...result,
      reason: "Insufficient player valuation data.",
    };
  }

  const team = index
    ? index.teamsById.get(teamId)![0]
    : universe.teams.find(t => t.id === teamId)!;

  const incoming = index
    ? incomingIds.flatMap(
        id => index.playersById.get(id) ?? []
      )
    : universe.players.filter(
        p => incomingIds.includes(p.id)
      );

  const outgoing = index
    ? outgoingIds.flatMap(
        id => index.playersById.get(id) ?? []
      )
    : universe.players.filter(
        p => outgoingIds.includes(p.id)
      );

  const currentRoster = index
    ? index.rosters.get(teamId) ?? []
    : universe.players.filter(
        p => p.organizationId === teamId
      );

  const remainingRoster = currentRoster.filter(
    p => !outgoingIds.includes(p.id)
  );

  function positionGroup(position: string): string {
    const normalized = position.trim().toUpperCase();

    if (["LF", "CF", "RF", "OF"].includes(normalized)) {
      return "OF";
    }

    if (["RP", "CP"].includes(normalized)) {
      return "RP";
    }

    return normalized;
  }

  function depth(
    roster: GMPlayer[],
    position: string
  ): number {
    return roster.filter(
      p =>
        p.onFortyMan &&
        p.rosterStatus !== "injured" &&
        positionGroup(p.position) === position
    ).length;
  }

  function playerValue(id: number): number {
    return valuations.get(id)!.tradeValue!;
  }

  result.incomingValue = incomingIds.reduce(
    (sum, id) => sum + playerValue(id),
    0
  );

  result.outgoingValue = outgoingIds.reduce(
    (sum, id) => sum + playerValue(id),
    0
  );

  const projectedIncoming: GMPlayer[] = incoming.map(p =>
    p.rosterStatus === "designated-for-assignment"
      ? {
          ...p,
          organizationId: teamId,
          onFortyMan: true,
          onActiveRoster: false,
          rosterStatus: "40-man",
        }
      : p
  );

  const finalRoster = [
    ...remainingRoster,
    ...projectedIncoming,
  ];

  const affectedPositions = new Set(
    [...projectedIncoming, ...outgoing]
      .filter(p => p.onFortyMan)
      .map(p => positionGroup(p.position))
  );

  function targetDepth(position: string): number {
    if (position === "SP") return 5;
    if (position === "RP") return 7;
    if (position === "OF") return 4;
    if (position === "C") return 2;
    return 1;
  }

  for (const position of affectedPositions) {
    const target = targetDepth(position);

    const before = Math.max(
      0,
      target - depth(currentRoster, position)
    );

    const after = Math.max(
      0,
      target - depth(finalRoster, position)
    );

    result.positionalAdjustment +=
      (before - after) * 2;
  }

  function salaryTotal(players: GMPlayer[]): number | null {
    if (players.some(p =>
      p.salaryMillions === null ||
      !Number.isFinite(p.salaryMillions) ||
      p.salaryMillions < 0 ||
      !["listed", "simulated"].includes(p.salaryType)
    )) {
      return null;
    }

    return players.reduce(
      (sum, p) => sum + p.salaryMillions!,
      0
    );
  }

  const incomingSalary = salaryTotal(incoming);
  const outgoingSalary = salaryTotal(outgoing);

  if (incomingSalary !== null && outgoingSalary !== null) {
    result.payrollChangeMillions =
      incomingSalary - outgoingSalary;
  }

  const budget =
    team.ownershipBudget?.flexiblePayrollMillions ??
    team.payrollBudgetMillions;

  if (
    team.payrollKnown &&
    Number.isFinite(team.payrollMillions) &&
    budget !== undefined &&
    Number.isFinite(budget) &&
    budget >= 0 &&
    result.payrollChangeMillions !== null &&
    result.payrollChangeMillions > 0 &&
    team.payrollMillions +
      result.payrollChangeMillions > budget
  ) {
    return {
      ...result,
      reason: "Trade exceeds available payroll flexibility.",
    };
  }

  result.netValue = Math.round(
    (
      result.incomingValue -
      result.outgoingValue +
      result.positionalAdjustment
    ) * 10
  ) / 10;

  const tolerance = Math.max(
    2,
    Math.abs(result.outgoingValue) * 0.1
  );

  if (result.netValue >= 0) {
    result.decision = "accept";
    result.reason =
      "Incoming package provides sufficient organizational value.";
  } else if (result.netValue >= -tolerance) {
    result.decision = "negotiate";
    result.reason =
      "Trade is close but requires additional value.";
  } else {
    result.decision = "reject";
    result.reason =
      "Incoming package does not provide sufficient value.";
  }

  return result;
}
