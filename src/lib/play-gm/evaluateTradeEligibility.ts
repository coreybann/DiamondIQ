import type {
  GMTradeEvaluationIndex,
} from "./tradeEvaluationIndex";

import { evaluateDFATradeEligibility } from "./evaluateDFATradeEligibility";
import { evaluateTradeCalendar } from "./evaluateTradeCalendar";
import type { GMUniverse } from "./universeTypes";
import type {
  GMTradeProposal,
  GMTradeEligibility,
} from "./tradeTypes";

export function evaluateTradeEligibility(
  universe: GMUniverse,
  proposal: GMTradeProposal,
  index?: GMTradeEvaluationIndex
): GMTradeEligibility {
  const reasons: string[] = [];

  function reject(reason: string): GMTradeEligibility {
    return {
      eligible: false,
      reasons: [reason],
      teamAFortyManAfter: null,
      teamBFortyManAfter: null,
    };
  }

  const {
    teamAId,
    teamBId,
    teamAPlayerIds,
    teamBPlayerIds,
  } = proposal;

  const calendar = evaluateTradeCalendar(
    universe.currentDate,
    universe.season
  );

  if (!calendar.tradesAllowed) {
    return reject(calendar.reason!);
  }

  if (teamAId === teamBId) {
    return reject("A team cannot trade with itself.");
  }

  const teamsA = index
    ? index.teamsById.get(teamAId) ?? []
    : universe.teams.filter(t => t.id === teamAId);

  const teamsB = index
    ? index.teamsById.get(teamBId) ?? []
    : universe.teams.filter(t => t.id === teamBId);

  if (teamsA.length !== 1 || teamsB.length !== 1) {
    return reject("Missing or duplicate trade organization.");
  }

  const teamA = teamsA[0];
  const teamB = teamsB[0];

  if (!teamAPlayerIds.length || !teamBPlayerIds.length) {
    return reject("Both organizations must offer players.");
  }

  const allIds = [...teamAPlayerIds, ...teamBPlayerIds];

  if (new Set(allIds).size !== allIds.length) {
    return reject("Duplicate player in trade proposal.");
  }

  for (const [team, ids] of [
    [teamA, teamAPlayerIds],
    [teamB, teamBPlayerIds],
  ] as const) {
    for (const id of ids) {
      const matches = index
        ? index.playersById.get(id) ?? []
        : universe.players.filter(p => p.id === id);

      if (matches.length !== 1) {
        return reject("Missing or duplicate trade player.");
      }

      const player = matches[0];

      if (
        player.organizationId !== team.id ||
        team.playerIds.filter(pid => pid === id).length !== 1 ||
        (index
          ? [...(index.owners.get(id) ?? [])]
              .some(owner => owner !== team.id)
          : universe.teams.some(
              t => t.id !== team.id &&
                t.playerIds.includes(id)
            ))
      ) {
        return reject("Invalid trade player ownership.");
      }

      if (player.rosterStatus === "free-agent") {
        return reject("Player is unavailable for trade.");
      }

      if (player.rosterStatus === "designated-for-assignment") {
        const dfa = evaluateDFATradeEligibility(
          universe, id, team.id
        );

        if (!dfa.eligible) {
          return reject(dfa.reason);
        }
      } else if (
        (universe.dfaRecords ?? []).some(
          r => r.playerId === id &&
            ["pending", "on-waivers", "cleared-waivers",
             "on-release-waivers"].includes(r.status)
        )
      ) {
        return reject("Player has an unresolved DFA transaction.");
      }

      if (
        (universe.releaseWaiverRecords ?? []).some(
          r => r.playerId === id &&
            r.status !== "claimed" &&
            r.status !== "released"
        )
      ) {
        return reject("Player has unresolved release waivers.");
      }
    }
  }

  function fortyManCount(ids: number[]): number {
    if (index) {
      return [...new Set(ids)].reduce(
        (sum, id) => sum +
          (index.playersById.get(id) ?? [])
            .filter(p => p.onFortyMan).length,
        0
      );
    }

    return universe.players.filter(
      p => ids.includes(p.id) && p.onFortyMan
    ).length;
  }

  function incomingFortyManCount(ids: number[]): number {
    if (index) {
      return [...new Set(ids)].reduce(
        (sum, id) => sum +
          (index.playersById.get(id) ?? [])
            .filter(p =>
              p.onFortyMan ||
              p.rosterStatus === "designated-for-assignment"
            ).length,
        0
      );
    }

    return universe.players.filter(p =>
      ids.includes(p.id) &&
      (
        p.onFortyMan ||
        p.rosterStatus === "designated-for-assignment"
      )
    ).length;
  }

  const teamAFortyManAfter =
    (index?.fortyManCounts.get(teamA.id) ??
      fortyManCount(teamA.playerIds)) -
    fortyManCount(teamAPlayerIds) +
    incomingFortyManCount(teamBPlayerIds);

  const teamBFortyManAfter =
    (index?.fortyManCounts.get(teamB.id) ??
      fortyManCount(teamB.playerIds)) -
    fortyManCount(teamBPlayerIds) +
    incomingFortyManCount(teamAPlayerIds);

  if (teamAFortyManAfter > 40) {
    reasons.push("First organization would exceed its 40-man roster.");
  }

  if (teamBFortyManAfter > 40) {
    reasons.push("Second organization would exceed its 40-man roster.");
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    teamAFortyManAfter,
    teamBFortyManAfter,
  };
}
