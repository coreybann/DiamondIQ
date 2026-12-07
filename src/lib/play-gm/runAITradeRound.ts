import {
  createTradeEvaluationIndex,
} from "./tradeEvaluationIndex";

import {
  evaluateTradeEligibility,
} from "./evaluateTradeEligibility";

import { evaluateDFATradeEligibility } from "./evaluateDFATradeEligibility";
import type { GMUniverse } from "./universeTypes";
import type { GMTradeProposal } from "./tradeTypes";
import type {
  GMTradePlayerValue,
} from "./evaluateTradePlayerValue";

import { evaluateTradeCalendar } from "./evaluateTradeCalendar";
import { evaluateTradePackage } from "./evaluateTradePackage";
import { executeTrade } from "./executeTrade";

export function runAITradeRound(
  universe: GMUniverse,
  humanTeamId: number,
  valuations: ReadonlyMap<number, GMTradePlayerValue>,
  maxTrades = 2,
  dfaOnly = false
) {
  if (!universe.teams.some(t => t.id === humanTeamId)) {
    throw new Error("Human organization not found.");
  }

  if (!Number.isInteger(maxTrades) || maxTrades < 0) {
    throw new Error("Invalid AI trade limit.");
  }

  let current = universe;

  const completed: GMTradeProposal[] = [];
  const usedTeams = new Set<number>();

  let evaluated = 0;

  function finish() {
    return {
      universe: current,
      completed,
      summary: {
        evaluated,
        completed: completed.length,
      },
    };
  }

  if (
    maxTrades === 0 ||
    !evaluateTradeCalendar(
      universe.currentDate,
      universe.season
    ).tradesAllowed
  ) {
    return finish();
  }

  const protectedPlayers = new Set(
    (universe.tradeNegotiations ?? [])
      .filter(n =>
        ["accepted", "counteroffer"].includes(n.status) &&
        n.updatedDate === universe.currentDate
      )
      .flatMap(n => [
        ...n.currentProposal.teamAPlayerIds,
        ...n.currentProposal.teamBPlayerIds,
      ])
  );

  const teams = universe.teams
    .filter(t => t.id !== humanTeamId)
    .sort((a, b) => a.id - b.id);

  let index = createTradeEvaluationIndex(current);

  const candidateCache = new Map<
    number,
    GMUniverse["players"]
  >();

  function candidates(teamId: number) {
    const cached = candidateCache.get(teamId);

    if (cached) return cached;

    const result = (index.rosters.get(teamId) ?? [])
      .filter(p => {
        const value = valuations.get(p.id);

        return (
          p.organizationId === teamId &&
          !protectedPlayers.has(p.id) &&
          (
            p.rosterStatus !== "designated-for-assignment" ||
            evaluateDFATradeEligibility(
              current, p.id, teamId
            ).eligible
          ) &&
          p.rosterStatus !== "free-agent" &&
          value !== undefined &&
          value.playerId === p.id &&
          value.tradeValue !== null &&
          Number.isFinite(value.tradeValue) &&
          value.tradeValue > 0 &&
          value.confidence !== "unavailable"
        );
      })
      .sort((a, b) =>
        Number(b.rosterStatus === "designated-for-assignment") -
        Number(a.rosterStatus === "designated-for-assignment") ||
        valuations.get(b.id)!.tradeValue! -
        valuations.get(a.id)!.tradeValue! ||
        a.id - b.id
      )
      .slice(0, 12);

    candidateCache.set(teamId, result);
    return result;
  }

  for (let i = 0; i < teams.length; i++) {
    if (completed.length >= maxTrades) break;

    const teamA = teams[i];

    if (usedTeams.has(teamA.id)) continue;

    const playersA = candidates(teamA.id);

    if (!playersA.length) continue;

    let best: {
      proposal: GMTradeProposal;
      benefit: number;
    } | null = null;

    for (let j = i + 1; j < teams.length; j++) {
      const teamB = teams[j];

      if (usedTeams.has(teamB.id)) continue;

      const playersB = candidates(teamB.id);

      for (const playerA of playersA) {
        for (const playerB of playersB) {
          const includesDFA =
            playerA.rosterStatus === "designated-for-assignment" ||
            playerB.rosterStatus === "designated-for-assignment";

          if (dfaOnly && !includesDFA) {
            continue;
          }

          const valueA =
            valuations.get(playerA.id)!.tradeValue!;

          const valueB =
            valuations.get(playerB.id)!.tradeValue!;

          if (
            Math.abs(valueA - valueB) >
            Math.max(4, Math.max(valueA, valueB) * 0.2)
          ) {
            continue;
          }

          const proposal: GMTradeProposal = {
            teamAId: teamA.id,
            teamBId: teamB.id,
            teamAPlayerIds: [playerA.id],
            teamBPlayerIds: [playerB.id],
          };

          evaluated++;

          const eligibility = evaluateTradeEligibility(
            current, proposal, index
          );

          if (!eligibility.eligible) continue;

          const evaluationA = evaluateTradePackage(
            current, proposal, teamA.id, valuations,
            index, eligibility
          );

          if (evaluationA.decision !== "accept") {
            continue;
          }

          const evaluationB = evaluateTradePackage(
            current, proposal, teamB.id, valuations,
            index, eligibility
          );

          if (evaluationB.decision !== "accept") {
            continue;
          }

          // Avoid pointless exchanges of equivalent players.
          if (
            evaluationA.netValue <= 0 ||
            evaluationB.netValue <= 0
          ) {
            continue;
          }

          const benefit =
            evaluationA.netValue +
            evaluationB.netValue +
            (includesDFA ? 5 : 0);

          if (!best || benefit > best.benefit) {
            best = { proposal, benefit };
          }
        }
      }
    }

    if (best) {
      current = executeTrade(current, best.proposal);

      index = createTradeEvaluationIndex(current);
      candidateCache.clear();

      completed.push(best.proposal);

      usedTeams.add(best.proposal.teamAId);
      usedTeams.add(best.proposal.teamBId);
    }
  }

  return finish();
}
