import type {
  GMUniverse,
  GMPlayer,
  GMTeam,
} from "./universeTypes";
import type { GMTradeProposal } from "./tradeTypes";
import { evaluateTradeEligibility } from "./evaluateTradeEligibility";
import { validateUniverseRosters } from "./validateUniverseRosters";

export function executeTrade(
  universe: GMUniverse,
  proposal: GMTradeProposal
): GMUniverse {
  validateUniverseRosters(universe.teams, universe.players);

  const eligibility = evaluateTradeEligibility(
    universe,
    proposal
  );

  if (!eligibility.eligible) {
    throw new Error(eligibility.reasons.join(" "));
  }

  const {
    teamAId,
    teamBId,
    teamAPlayerIds,
    teamBPlayerIds,
  } = proposal;

  const teamA = universe.teams.find(t => t.id === teamAId)!;
  const teamB = universe.teams.find(t => t.id === teamBId)!;

  const outgoingA = new Set(teamAPlayerIds);
  const outgoingB = new Set(teamBPlayerIds);

  const playersA = universe.players.filter(
    p => outgoingA.has(p.id)
  );

  const playersB = universe.players.filter(
    p => outgoingB.has(p.id)
  );

  function knownSalary(player: GMPlayer): boolean {
    return (
      player.salaryMillions !== null &&
      Number.isFinite(player.salaryMillions) &&
      player.salaryMillions >= 0 &&
      (
        player.salaryType === "listed" ||
        player.salaryType === "simulated"
      )
    );
  }

  const salariesKnown = [...playersA, ...playersB]
    .every(knownSalary);

  function salaryTotal(players: GMPlayer[]): number {
    return players.reduce(
      (sum, p) => sum + (p.salaryMillions ?? 0),
      0
    );
  }

  const salaryA = salariesKnown ? salaryTotal(playersA) : 0;
  const salaryB = salariesKnown ? salaryTotal(playersB) : 0;

  function updateTeam(
    team: GMTeam,
    outgoing: Set<number>,
    incoming: number[],
    salaryChange: number
  ): GMTeam {
    const projectedPayroll =
      team.payrollMillions + salaryChange;

    const payrollKnown =
      team.payrollKnown &&
      salariesKnown &&
      Number.isFinite(projectedPayroll) &&
      projectedPayroll >= 0;

    return {
      ...team,
      playerIds: [
        ...team.playerIds.filter(id => !outgoing.has(id)),
        ...incoming,
      ],
      payrollMillions: payrollKnown
        ? projectedPayroll
        : team.payrollMillions,
      payrollKnown,
    };
  }

  function transferPlayer(
    player: GMPlayer,
    organizationId: number
  ): GMPlayer {
    return {
      ...player,
      organizationId,
      onFortyMan:
        player.onFortyMan ||
        player.rosterStatus === "designated-for-assignment",
      onActiveRoster: false,
      rosterStatus: player.rosterStatus === "injured"
        ? "injured"
        : (
            player.onFortyMan ||
            player.rosterStatus === "designated-for-assignment"
          )
          ? "40-man"
          : "minor-league",
    };
  }

  const updated: GMUniverse = {
    ...universe,

    teams: universe.teams.map(team => {
      if (team.id === teamAId) {
        return updateTeam(
          team,
          outgoingA,
          teamBPlayerIds,
          salaryB - salaryA
        );
      }

      if (team.id === teamBId) {
        return updateTeam(
          team,
          outgoingB,
          teamAPlayerIds,
          salaryA - salaryB
        );
      }

      return team;
    }),

    players: universe.players.map(player => {
      if (outgoingA.has(player.id)) {
        return transferPlayer(player, teamBId);
      }

      if (outgoingB.has(player.id)) {
        return transferPlayer(player, teamAId);
      }

      return player;
    }),

    dfaRecords: universe.dfaRecords?.map(record => {
      if (record.status !== "pending") {
        return record;
      }

      const acquiringTeamId =
        outgoingA.has(record.playerId)
          ? teamBId
          : outgoingB.has(record.playerId)
            ? teamAId
            : null;

      if (acquiringTeamId === null) {
        return record;
      }

      return {
        ...record,
        status: "traded" as const,
        resolvedDate: universe.currentDate,
        acquiringTeamId,
      };
    }),

    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "trade",
        teamIds: [teamAId, teamBId],
        playerIds: [
          ...teamAPlayerIds,
          ...teamBPlayerIds,
        ],
        description:
          `${teamA.name} traded ` +
          `${playersA.map(p => p.name).join(", ")} ` +
          `to ${teamB.name} for ` +
          `${playersB.map(p => p.name).join(", ")}.`,
      },
    ],
  };

  validateUniverseRosters(updated.teams, updated.players);

  return updated;
}
