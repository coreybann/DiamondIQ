import { hasActiveRuleFiveRestriction } from "./processRuleFiveRosterObligations";
import type {
  GMFreeAgentCandidate,
} from "./freeAgentTypes";
import type { GMUniverse } from "./universeTypes";
import {
  validateOutrightPlayerDecision,
} from "./validateOutrightPlayerDecision";
import {
  evaluateOutrightElectionFinancials,
} from "./evaluateOutrightElectionFinancials";
import {
  createRetainedSalaryObligation,
} from "./createRetainedSalaryObligation";

export function executeOutrightFreeAgencyElection(
  universe: GMUniverse,
  teamId: number,
  recordId: string
): GMUniverse {
  const records = universe.dfaRecords ?? [];

  const matches = records.filter(
    record => record.id === recordId
  );

  if (matches.length !== 1) {
    throw new Error("Invalid DFA record.");
  }

  const record = matches[0];

  if (hasActiveRuleFiveRestriction(
    universe,
    record.playerId
  )) {
    throw new Error(
      "Rule 5 return rights must be resolved first."
    );
  }


  if (record.teamId !== teamId) {
    throw new Error("Team does not own this DFA record.");
  }

  if (record.status !== "cleared-waivers") {
    throw new Error("Player must clear waivers before election.");
  }

  if (
    !record.waiverDeadline ||
    universe.currentDate < record.waiverDeadline ||
    record.resolvedDate !== null ||
    record.acquiringTeamId !== null
  ) {
    throw new Error("Invalid cleared-waiver record.");
  }

  if (universe.currentDate > record.resolutionDeadline) {
    throw new Error("DFA resolution deadline has passed.");
  }

  const teams = universe.teams.filter(
    team => team.id === teamId
  );

  const players = universe.players.filter(
    player => player.id === record.playerId
  );

  if (teams.length !== 1 || players.length !== 1) {
    throw new Error("Invalid election ownership.");
  }

  const team = teams[0];
  const player = players[0];

  if (
    player.organizationId !== teamId ||
    team.playerIds.filter(id => id === player.id).length !== 1 ||
    universe.teams.some(
      other =>
        other.id !== teamId &&
        other.playerIds.includes(player.id)
    )
  ) {
    throw new Error("Invalid election ownership.");
  }

  if (
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    throw new Error("Invalid election roster status.");
  }

  if (
    records.some(
      other =>
        other.id !== recordId &&
        other.playerId === player.id &&
        ["pending", "on-waivers", "cleared-waivers"].includes(
          other.status
        )
    )
  ) {
    throw new Error("Conflicting unresolved DFA record.");
  }

  if (
    (universe.waiverClaims ?? []).some(
      claim =>
        claim.dfaRecordId === recordId &&
        ["pending", "awarded"].includes(claim.status)
    )
  ) {
    throw new Error("Unresolved or awarded waiver claim.");
  }

  const decision = validateOutrightPlayerDecision(
    player,
    "elect-free-agency"
  );

  if (!decision.valid) {
    throw new Error("Player is not eligible to elect free agency.");
  }

  const financials =
    evaluateOutrightElectionFinancials(player);

  if (!financials.eligible) {
    throw new Error("Invalid election financial eligibility.");
  }

  const obligations =
    universe.retainedSalaryObligations ?? [];

  if (
    obligations.some(
      obligation =>
        obligation.source === "outright-election" &&
        obligation.sourceRecordId === recordId
    )
  ) {
    throw new Error("Election salary obligation already exists.");
  }

  const obligation = createRetainedSalaryObligation({
    teamId,
    playerId: player.id,
    sourceRecordId: recordId,
    source: "outright-election",
    season: universe.season,
    createdDate: universe.currentDate,
    annualSalaryMillions: player.salaryMillions,
    retainedSalaryMillions: null,
  });

  const candidates = universe.freeAgentCandidates ?? [];

  const candidate: GMFreeAgentCandidate = {
    playerId: player.id,
    name: player.name,
    formerTeam: team.abbreviation,
    reportedSigningTeam: null,
    availability: "available",
    evidence: [],
  };

  return {
    ...universe,

    players: universe.players.map(entry =>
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
          }
        : entry
    ),

    teams: universe.teams.map(entry =>
      entry.id === teamId
        ? {
            ...entry,
            playerIds: entry.playerIds.filter(
              id => id !== player.id
            ),
            payrollKnown: false,
          }
        : entry
    ),

    dfaRecords: records.map(entry =>
      entry.id === recordId
        ? {
            ...entry,
            status: "released",
            resolvedDate: universe.currentDate,
          }
        : entry
    ),

    freeAgentCandidates: [
      ...candidates.filter(
        entry => entry.playerId !== player.id
      ),
      candidate,
    ],

    retainedSalaryObligations: [
      ...obligations,
      obligation,
    ],

    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "release",
        teamIds: [teamId],
        playerIds: [player.id],
        description:
          `${player.name} elected free agency after ` +
          `clearing outright waivers with ${team.name}.`,
      },
    ],
  };
}
