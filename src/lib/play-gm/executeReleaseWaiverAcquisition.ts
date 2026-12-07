import { evaluateReleaseWaiverAcquisitionEligibility } from "./evaluateReleaseWaiverAcquisitionEligibility";
import { validateUniverseRosters } from "./validateUniverseRosters";
import type { GMReleaseWaiverAcquisitionAccounting } from "./releaseWaiverAccountingTypes";
import type { GMUniverse } from "./universeTypes";
import type { ReleaseWaiverFinancialVerification } from "./validateReleaseWaiverFinancialVerification";
import {
  validateReleaseWaiverAcquisitionAuthorization,
  type ReleaseWaiverAcquisitionAuthorization,
} from "./authorizeReleaseWaiverAcquisition";
import { evaluateReleaseWaiverAcquisitionReadiness } from "./evaluateReleaseWaiverAcquisitionReadiness";

export function executeReleaseWaiverAcquisition(
  universe: GMUniverse,
  releaseRecordId: string,
  verification: ReleaseWaiverFinancialVerification,
  authorization: ReleaseWaiverAcquisitionAuthorization
): GMUniverse {
  const validation =
    validateReleaseWaiverAcquisitionAuthorization(
      universe,
      releaseRecordId,
      authorization,
      verification
    );

  if (!validation.valid) {
    throw new Error(
      validation.reason ??
        "Release waiver acquisition authorization is invalid."
    );
  }

  const readiness =
    evaluateReleaseWaiverAcquisitionReadiness(
      universe,
      releaseRecordId,
      verification
    );

  if (
    !readiness.structurallyReady ||
    readiness.playerId === null ||
    readiness.originatingTeamId === null ||
    readiness.acquiringTeamId === null ||
    readiness.winningClaimId === null ||
    readiness.projectedOriginatingPayrollMillions === null ||
    readiness.projectedAcquiringPayrollMillions === null
  ) {
    throw new Error(
      readiness.reason ??
        "Release waiver acquisition requirements are incomplete."
    );
  }

  const releaseRecords = universe.releaseWaiverRecords ?? [];
  const releaseClaims = universe.releaseWaiverClaims ?? [];
  const dfaRecords = universe.dfaRecords ?? [];

  const releaseRecord = releaseRecords.find(
    entry => entry.id === releaseRecordId
  )!;

  const player = universe.players.find(
    entry => entry.id === readiness.playerId
  )!;

  const originatingTeam = universe.teams.find(
    entry => entry.id === readiness.originatingTeamId
  )!;

  const acquiringTeam = universe.teams.find(
    entry => entry.id === readiness.acquiringTeamId
  )!;

  const accountingHistory =
    universe.releaseWaiverAcquisitionAccounting ?? [];

  if (
    accountingHistory.some(
      entry =>
        entry.releaseRecordId === releaseRecordId ||
        entry.authorization.id === authorization.id
    )
  ) {
    throw new Error(
      "Release waiver acquisition accounting already exists."
    );
  }

  if (
    readiness.remainingContractSalaryMillions === null ||
    readiness.currentSeasonSalaryTransferMillions === null ||
    readiness.waiverFeeMillions === null ||
    player.salaryMillions === null
  ) {
    throw new Error(
      "Release waiver acquisition accounting is incomplete."
    );
  }

  const accounting: GMReleaseWaiverAcquisitionAccounting = {
    id: crypto.randomUUID(),
    releaseRecordId,
    dfaRecordId: releaseRecord.dfaRecordId,
    winningClaimId: readiness.winningClaimId,
    playerId: player.id,
    originatingTeamId: originatingTeam.id,
    acquiringTeamId: acquiringTeam.id,
    season: universe.season,
    acquisitionDate: universe.currentDate,

    annualSalaryMillions: player.salaryMillions,
    remainingContractSalaryMillions:
      readiness.remainingContractSalaryMillions,
    currentSeasonSalaryTransferMillions:
      readiness.currentSeasonSalaryTransferMillions,

    originatingPayrollBeforeMillions:
      originatingTeam.payrollMillions,
    originatingPayrollAfterMillions:
      readiness.projectedOriginatingPayrollMillions,
    acquiringPayrollBeforeMillions:
      acquiringTeam.payrollMillions,
    acquiringPayrollAfterMillions:
      readiness.projectedAcquiringPayrollMillions,

    waiverFeeMillions: readiness.waiverFeeMillions,
    waiverFeeSettlementStatus: "pending",

    authorization: structuredClone(authorization),
  };

  const updated: GMUniverse = {
    ...universe,

    releaseWaiverAcquisitionAccounting: [
      ...accountingHistory,
      accounting,
    ],

    players: universe.players.map(entry =>
      entry.id === player.id
        ? {
            ...entry,
            organizationId: acquiringTeam.id,
            rosterStatus: "40-man",
            onFortyMan: true,
            onActiveRoster: false,
          }
        : entry
    ),

    teams: universe.teams.map(entry => {
      if (entry.id === originatingTeam.id) {
        return {
          ...entry,
          playerIds: entry.playerIds.filter(
            id => id !== player.id
          ),
          payrollMillions:
            readiness.projectedOriginatingPayrollMillions!,
        };
      }

      if (entry.id === acquiringTeam.id) {
        return {
          ...entry,
          playerIds: [...entry.playerIds, player.id],
          payrollMillions:
            readiness.projectedAcquiringPayrollMillions!,
        };
      }

      return entry;
    }),

    releaseWaiverRecords: releaseRecords.map(entry =>
      entry.id === releaseRecordId
        ? {
            ...entry,
            status: "claimed",
            resolvedDate: universe.currentDate,
          }
        : entry
    ),

    releaseWaiverClaims: releaseClaims.map(entry =>
      entry.id === readiness.winningClaimId
        ? {
            ...entry,
            status: "accepted",
            resolvedDate: universe.currentDate,
          }
        : entry
    ),

    dfaRecords: dfaRecords.map(entry =>
      entry.id === releaseRecord.dfaRecordId
        ? {
            ...entry,
            status: "claimed",
            acquiringTeamId: acquiringTeam.id,
            resolvedDate: universe.currentDate,
          }
        : entry
    ),

    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [
          originatingTeam.id,
          acquiringTeam.id,
        ],
        playerIds: [player.id],
        description:
          `${acquiringTeam.name} acquired ${player.name} ` +
          `from ${originatingTeam.name} on unconditional ` +
          `release waivers. Financial authorization: ` +
          `${authorization.id}.`,
      },
    ],
  };

  return updated;
}


export function executeReleaseWaiverAcquisitionWithPendingFinancials(
  universe: GMUniverse,
  releaseRecordId: string
): GMUniverse {
  validateUniverseRosters(
    universe.teams,
    universe.players
  );

  const eligibility =
    evaluateReleaseWaiverAcquisitionEligibility(
      universe,
      releaseRecordId
    );

  if (!eligibility.eligible) {
    throw new Error(
      eligibility.reason ??
      "Release waiver acquisition is ineligible."
    );
  }

  const record = (universe.releaseWaiverRecords ?? []).find(
    entry => entry.id === releaseRecordId
  )!;

  const player = universe.players.find(
    entry => entry.id === record.playerId
  )!;

  const origin = universe.teams.find(
    entry => entry.id === record.originatingTeamId
  )!;

  const acquiring = universe.teams.find(
    entry => entry.id === record.claimingTeamId
  )!;

  const claims = universe.releaseWaiverClaims ?? [];

  const selected = claims.filter(
    claim =>
      claim.releaseWaiverRecordId === record.id &&
      claim.status === "selected" &&
      claim.claimingTeamId === acquiring.id
  );

  if (selected.length !== 1) {
    throw new Error("Invalid selected release waiver claim.");
  }

  if (
    (universe.releaseWaiverAcquisitionAccounting ?? []).some(
      entry => entry.releaseRecordId === record.id
    )
  ) {
    throw new Error("Acquisition accounting already exists.");
  }

  const updated: GMUniverse = {
    ...universe,

    players: universe.players.map(entry =>
      entry.id === player.id
        ? {
            ...entry,
            organizationId: acquiring.id,
            rosterStatus: "40-man",
            onFortyMan: true,
            onActiveRoster: false,
          }
        : entry
    ),

    teams: universe.teams.map(entry => {
      if (entry.id === origin.id) {
        return {
          ...entry,
          playerIds: entry.playerIds.filter(
            id => id !== player.id
          ),
          payrollKnown: false,
        };
      }

      if (entry.id === acquiring.id) {
        return {
          ...entry,
          playerIds: [...entry.playerIds, player.id],
          payrollKnown: false,
        };
      }

      return entry;
    }),

    releaseWaiverRecords:
      (universe.releaseWaiverRecords ?? []).map(entry =>
        entry.id === record.id
          ? {
              ...entry,
              status: "claimed",
              resolvedDate: universe.currentDate,
              financialReconciliationPending: true,
            }
          : entry
      ),

    releaseWaiverClaims: claims.map(entry =>
      entry.id === selected[0].id
        ? {
            ...entry,
            status: "accepted",
            resolvedDate: universe.currentDate,
          }
        : entry
    ),

    dfaRecords: (universe.dfaRecords ?? []).map(entry =>
      entry.id === record.dfaRecordId
        ? {
            ...entry,
            status: "claimed",
            acquiringTeamId: acquiring.id,
            resolvedDate: universe.currentDate,
          }
        : entry
    ),

    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [origin.id, acquiring.id],
        playerIds: [player.id],
        description:
          `${acquiring.name} acquired ${player.name} from ` +
          `${origin.name} on release waivers. ` +
          "Contract retained; financial reconciliation pending.",
      },
    ],
  };

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  return updated;
}
