import type { GMUniverse } from "./universeTypes";
import { evaluateContractExpiration } from "./evaluateContractExpiration";
import { loadArbitrationContractControls } from "./loadArbitrationContractControls";

export function executeContractDeparture(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  reason: "non-tender" | "contract-expiration",
  payrollInclusionConfirmed = false
): GMUniverse {
  const player = universe.players.find(
    entry => entry.id === playerId
  );

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (
    !player ||
    !team ||
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    throw new Error("Invalid player ownership.");
  }

  if (
    player.rosterStatus === "free-agent" ||
    player.rosterStatus === "designated-for-assignment" ||
    universe.dfaRecords?.some(record =>
      record.playerId === playerId &&
      record.resolvedDate === null
    )
  ) {
    throw new Error("Player has an ineligible roster status.");
  }

  if (
    reason !== "non-tender" &&
    reason !== "contract-expiration"
  ) {
    throw new Error("Invalid contract departure reason.");
  }

  const record = universe.arbitrationRecords?.find(
    entry =>
      entry.playerId === playerId &&
      entry.teamId === teamId &&
      entry.season === universe.season &&
      entry.status === "non-tender-pending"
  );

  if (reason === "non-tender") {
    if (
      !record ||
      !player.onFortyMan ||
      loadArbitrationContractControls(universe)
        .get(playerId) !== "renewable"
    ) {
      throw new Error("Confirmed non-tender eligibility required.");
    }

    if (
      player.contractTerms &&
      player.contractTerms.endSeason >= universe.season
    ) {
      throw new Error("Active guaranteed contract prevents non-tender.");
    }
  } else {
    const eligibility = evaluateContractExpiration(
      universe,
      teamId,
      playerId
    );

    if (!eligibility.eligible) {
      throw new Error(eligibility.reason);
    }

    if (
      !player.contractTerms ||
      player.contractTerms.source !== "simulated-contract"
    ) {
      throw new Error(
        "Sourced contract expiration requires option and terms review."
      );
    }
  }

  if (player.contractOption?.status === "pending") {
    throw new Error("Unresolved contract option.");
  }

  if (
    !payrollInclusionConfirmed ||
    player.salaryMillions === null ||
    !Number.isFinite(player.salaryMillions) ||
    player.salaryMillions < 0 ||
    player.salaryType === "unknown" ||
    player.salaryType === "projected" ||
    !team.payrollKnown ||
    !Number.isFinite(team.payrollMillions)
  ) {
    throw new Error("Contract departure requires financial review.");
  }

  const payroll = Math.round(
    (team.payrollMillions - player.salaryMillions) * 100
  ) / 100;

  if (!Number.isFinite(payroll) || payroll < 0) {
    throw new Error("Invalid resulting payroll.");
  }

  return {
    ...universe,
    players: universe.players.map(entry =>
      entry.id === playerId
        ? {
            ...entry,
            organizationId: null,
            rosterStatus: "free-agent" as const,
            onFortyMan: false,
            onActiveRoster: false,
            salaryMillions: null,
            salaryType: "unknown" as const,
            contractStatus: "Free Agent",
            contractTerms: undefined,
            contractOption: undefined,
          }
        : entry
    ),
    teams: universe.teams.map(entry =>
      entry.id === teamId
        ? {
            ...entry,
            playerIds: entry.playerIds.filter(
              id => id !== playerId
            ),
            payrollMillions: payroll,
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
    arbitrationRecords:
      universe.arbitrationRecords?.map(entry =>
        reason === "non-tender" &&
        entry.id === record?.id
          ? {
              ...entry,
              status: "non-tendered" as const,
              resolutionDate: universe.currentDate,
            }
          : entry
      ),
    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "release",
        teamIds: [teamId],
        playerIds: [playerId],
        description:
          reason === "non-tender"
            ? team.name + " non-tendered " + player.name + "."
            : player.name + " entered free agency following contract expiration.",
      },
    ],
  };
}
