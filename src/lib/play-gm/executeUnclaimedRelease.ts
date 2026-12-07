import type { GMUniverse } from "./universeTypes";
import { validateReleaseWaiverPlayerDecision } from "./validateReleaseWaiverPlayerDecision";
import { evaluateUnclaimedReleaseEligibility } from "./evaluateUnclaimedReleaseEligibility";
import { buildUnclaimedReleaseRetainedSalary } from "./buildUnclaimedReleaseRetainedSalary";
import { validateUniverseRosters } from "./validateUniverseRosters";

export function executeUnclaimedRelease(
  universe: GMUniverse,
  releaseRecordId: string,
  remainingGuaranteedSalaryMillions: number | null = null
): GMUniverse {
  validateUniverseRosters(
    universe.teams,
    universe.players
  );

  const record = (universe.releaseWaiverRecords ?? []).find(
    entry => entry.id === releaseRecordId
  );

  const rejected =
    record?.status === "awaiting-player-decision" &&
    record.playerDecision === "rejected";

  let winningClaimId: string | null = null;
  let releaseUniverse = universe;

  if (rejected) {
    const decisionDate = record.playerDecisionDate;

    if (
      decisionDate === null ||
      decisionDate <= record.waiverDeadline ||
      decisionDate > universe.currentDate
    ) {
      throw new Error("Invalid rejection decision date.");
    }

    const pendingUniverse: GMUniverse = {
      ...universe,
      currentDate: decisionDate,
      releaseWaiverRecords:
        (universe.releaseWaiverRecords ?? []).map(entry =>
          entry.id === releaseRecordId
            ? {
                ...entry,
                playerDecision: "pending",
                playerDecisionDate: null,
              }
            : entry
        ),
    };

    const validation = validateReleaseWaiverPlayerDecision(
      pendingUniverse,
      releaseRecordId,
      "rejected"
    );

    if (!validation.valid || validation.winningClaimId === null) {
      throw new Error(
        validation.reason ?? "Invalid rejected waiver claim."
      );
    }

    winningClaimId = validation.winningClaimId;

    // Temporary eligibility view only.
    // Original claim history is preserved in the final universe.
    releaseUniverse = {
      ...universe,
      releaseWaiverRecords:
        (universe.releaseWaiverRecords ?? []).map(entry =>
          entry.id === releaseRecordId
            ? {
                ...entry,
                status: "cleared-release-waivers",
                claimingTeamId: null,
                playerDecision: null,
                playerDecisionDate: null,
              }
            : entry
        ),
      releaseWaiverClaims:
        (universe.releaseWaiverClaims ?? []).filter(
          entry => entry.releaseWaiverRecordId !== releaseRecordId
        ),
    };
  }

  const eligibility =
    evaluateUnclaimedReleaseEligibility(
      releaseUniverse,
      releaseRecordId
    );

  if (
    !eligibility.eligible ||
    eligibility.playerId === null ||
    eligibility.originatingTeamId === null ||
    eligibility.dfaRecordId === null
  ) {
    throw new Error(
      eligibility.reason ??
        "Player is not eligible for unconditional release."
    );
  }

  const obligation =
    buildUnclaimedReleaseRetainedSalary(
      releaseUniverse,
      releaseRecordId,
      remainingGuaranteedSalaryMillions
    );

  if (rejected) {
    // Remaining compensation after termination is forfeited.
    // Accrued compensation and payroll reconciliation remain
    // subject to the existing financial review process.
    obligation.totalRetainedSalaryMillions = 0;
    obligation.totalForfeitedSalaryMillions =
      remainingGuaranteedSalaryMillions;
    obligation.retainedSalaryMillions = 0;
    obligation.status = "requires-review";
  }

  const player = universe.players.find(
    entry => entry.id === eligibility.playerId
  )!;

  const team = universe.teams.find(
    entry => entry.id === eligibility.originatingTeamId
  )!;

  const updated: GMUniverse = {
    ...universe,

    players: universe.players.map(
      entry =>
        entry.id === player.id
          ? {
              ...entry,
              organizationId: null,
              rosterStatus: "free-agent",
              onFortyMan: false,
              onActiveRoster: false,
              salaryMillions: null,
              salaryType: "unknown",
              contractStatus: "Free agent",
              ...(entry.assignmentRights
                ?.deferredOutrightElection?.status === "pending"
                ? {
                    assignmentRights: {
                      ...entry.assignmentRights,
                      deferredOutrightElection: {
                        ...entry.assignmentRights.deferredOutrightElection,
                        status: "cancelled" as const,
                      },
                    },
                  }
                : {}),
            }
          : entry
    ),

    teams: universe.teams.map(
      entry =>
        entry.id === team.id
          ? {
              ...entry,
              playerIds: entry.playerIds.filter(
                id => id !== player.id
              ),
              payrollKnown: false,
            }
          : entry
    ),

    releaseWaiverRecords:
      (universe.releaseWaiverRecords ?? []).map(
        entry =>
          entry.id === releaseRecordId
            ? {
                ...entry,
                status: "released",
                resolvedDate: universe.currentDate,
              }
            : entry
      ),

    ...(rejected
      ? {
          releaseWaiverClaims:
            (universe.releaseWaiverClaims ?? []).map(entry =>
              entry.id === winningClaimId
                ? {
                    ...entry,
                    status: "rejected" as const,
                    resolvedDate: universe.currentDate,
                  }
                : entry
            ),
        }
      : {}),

    dfaRecords:
      (universe.dfaRecords ?? []).map(
        entry =>
          entry.id === eligibility.dfaRecordId
            ? {
                ...entry,
                status: "released",
                resolvedDate: universe.currentDate,
                acquiringTeamId: null,
              }
            : entry
      ),

    freeAgentCandidates: [
      ...(universe.freeAgentCandidates ?? []).filter(
        candidate => candidate.playerId !== player.id
      ),
      {
        playerId: player.id,
        name: player.name,
        formerTeam: team.abbreviation,
        reportedSigningTeam: null,
        availability: "available",
        evidence: [],
      },
    ],

    retainedSalaryObligations: [
      ...(universe.retainedSalaryObligations ?? []),
      obligation,
    ],

    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "release",
        teamIds: [team.id],
        playerIds: [player.id],
        description:
          rejected
            ? `${player.name} rejected a release waiver claim ` +
              `and terminated his contract with ${team.name}. ` +
              `The player became a free agent. ` +
              `Remaining compensation was forfeited.`
            : `${team.name} unconditionally released ` +
              `${player.name} after clearing release waivers. ` +
              `The player became a free agent. ` +
              `Retained salary requires financial review.`,
      },
    ],
  };

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  if (
    updated.players.length !== universe.players.length ||
    updated.teams.length !== universe.teams.length
  ) {
    throw new Error(
      "Unconditional release changed universe entity counts."
    );
  }

  return updated;
}
