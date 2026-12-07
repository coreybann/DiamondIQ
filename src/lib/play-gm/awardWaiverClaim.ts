import { synchronizeRuleFiveWaiverDisposition } from "./resolveRuleFiveRosterObligation";
import {
  cancelDeferredElectionOnRosterReturn,
} from "./cancelDeferredElectionOnRosterReturn";
import type { GMUniverse } from "./universeTypes";
import { validateWaiverClaimAward } from "./validateWaiverClaimAward";
import { selectFranchiseWinningWaiverClaim } from "./selectFranchiseWinningWaiverClaim";
import { selectWaiverPrioritySeason } from "./selectWaiverPrioritySeason";

export function awardWaiverClaim(
  universe: GMUniverse,
  claimId: string,
  regularSeasonOpeningDate: string,
  championshipSeasonStartDates: readonly string[]
): GMUniverse {
  const eligibility = validateWaiverClaimAward(
    universe,
    claimId
  );

  if (!eligibility.eligible) {
    throw new Error(eligibility.reason);
  }

  const claim = universe.waiverClaims!.find(
    entry => entry.id === claimId
  )!;

  const record = universe.dfaRecords!.find(
    entry => entry.id === claim.dfaRecordId
  )!;

  const pendingClaims = universe.waiverClaims!.filter(
    entry =>
      entry.dfaRecordId === record.id &&
      entry.status === "pending"
  );

  for (const pending of pendingClaims) {
    const validation = validateWaiverClaimAward(
      universe,
      pending.id
    );

    if (!validation.eligible) {
      throw new Error(
        `Pending claim requires review: ${validation.reason}`
      );
    }
  }

  const priority = selectWaiverPrioritySeason(
    universe.currentDate,
    universe.season,
    regularSeasonOpeningDate
  );

  const selection = selectFranchiseWinningWaiverClaim(
    universe,
    record.id,
    priority.referenceSeason,
    championshipSeasonStartDates
  );

  if (
    selection.status !== "winner" ||
    selection.winningTeamId !== claim.claimingTeamId
  ) {
    throw new Error(
      "Claim does not have confirmed winning waiver priority."
    );
  }

  const player = universe.players.find(
    entry => entry.id === claim.playerId
  )!;

  const originatingTeam = universe.teams.find(
    team => team.id === claim.originatingTeamId
  )!;

  const claimingTeam = universe.teams.find(
    team => team.id === claim.claimingTeamId
  )!;

  const salary = player.salaryMillions;

  if (
    salary !== null &&
    (!Number.isFinite(salary) || salary < 0)
  ) {
    throw new Error("Invalid player salary.");
  }

  const transferredSalary = salary ?? 0;

  if (
    !Number.isFinite(originatingTeam.payrollMillions) ||
    !Number.isFinite(claimingTeam.payrollMillions) ||
    originatingTeam.payrollMillions < 0 ||
    claimingTeam.payrollMillions < 0
  ) {
    throw new Error("Invalid organization payroll.");
  }

  if (
    originatingTeam.payrollMillions + 0.000001 <
    transferredSalary
  ) {
    throw new Error(
      "Originating payroll cannot support salary transfer."
    );
  }

  function roundPayroll(value: number): number {
    return Math.round(value * 1000000) / 1000000;
  }

  const updated: GMUniverse = {
    ...universe,

    players: universe.players.map(entry =>
      entry.id === player.id
        ? cancelDeferredElectionOnRosterReturn({
            ...entry,
            organizationId: claimingTeam.id,
            rosterStatus: "40-man",
            onFortyMan: true,
            onActiveRoster: false,
          })
        : entry
    ),

    teams: universe.teams.map(team => {
      if (team.id === originatingTeam.id) {
        return {
          ...team,
          playerIds: team.playerIds.filter(
            id => id !== player.id
          ),
          payrollMillions: roundPayroll(
            Math.max(
              0,
              team.payrollMillions - transferredSalary
            )
          ),
        };
      }

      if (team.id === claimingTeam.id) {
        return {
          ...team,
          playerIds: [...team.playerIds, player.id],
          payrollMillions: roundPayroll(
            team.payrollMillions + transferredSalary
          ),
          payrollKnown:
            team.payrollKnown && salary !== null,
        };
      }

      return team;
    }),

    dfaRecords: universe.dfaRecords!.map(entry =>
      entry.id === record.id
        ? {
            ...entry,
            status: "claimed",
            resolvedDate: universe.currentDate,
            acquiringTeamId: claimingTeam.id,
          }
        : entry
    ),

    waiverClaims: universe.waiverClaims!.map(entry => {
      if (
        entry.dfaRecordId !== record.id ||
        entry.status !== "pending"
      ) {
        return entry;
      }

      const won = entry.id === claim.id;

      return {
        ...entry,
        status: won ? "awarded" : "unsuccessful",
        resolvedDate: universe.currentDate,
        resolutionReason: won
          ? "Organization awarded player on waivers."
          : "Another organization held higher waiver priority.",
      };
    }),

    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [
          originatingTeam.id,
          claimingTeam.id,
        ],
        playerIds: [player.id],
        description:
          `${claimingTeam.name} claimed ${player.name} ` +
          `off waivers from ${originatingTeam.name}.`,
      },
    ],
  };
  return synchronizeRuleFiveWaiverDisposition(updated, record.id);
}
