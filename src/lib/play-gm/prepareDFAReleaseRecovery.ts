import type { GMUniverse } from "./universeTypes";
import { calculateWaiverDeadline } from "./calculateWaiverDeadline";
import { evaluateDFAReleaseEligibility } from "./evaluateDFAReleaseEligibility";
import { hasActiveRuleFiveRestriction } from "./processRuleFiveRosterObligations";

export function prepareDFAReleaseRecovery(
  universe: GMUniverse,
  teamId: number,
  recordId: string
): GMUniverse {
  const records = universe.dfaRecords ?? [];
  const matches = records.filter(record => record.id === recordId);

  if (matches.length !== 1) return universe;

  const record = matches[0];

  if (
    record.teamId !== teamId ||
    record.status !== "cleared-waivers" ||
    hasActiveRuleFiveRestriction(universe, record.playerId)
  ) return universe;

  const deadline = calculateWaiverDeadline(universe.currentDate);

  if (deadline <= record.resolutionDeadline) return universe;

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(record.resolutionDeadline) ||
    !Number.isFinite(Date.parse(record.resolutionDeadline)) ||
    new Date(record.resolutionDeadline).toISOString().slice(0, 10)
      !== record.resolutionDeadline ||
    record.resolutionDeadline < record.designationDate
  ) return universe;

  const prepared: GMUniverse = {
    ...universe,
    dfaRecords: records.map(entry =>
      entry.id === recordId
        ? { ...entry, resolutionDeadline: deadline }
        : entry
    ),
  };

  if (!evaluateDFAReleaseEligibility(
    prepared, teamId, recordId
  ).eligible) return universe;

  return {
    ...prepared,
    transactions: [
      ...prepared.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [teamId],
        playerIds: [record.playerId],
        description:
          "Simulation DFA recovery: resolution deadline extended " +
          "from " + record.resolutionDeadline + " to " + deadline +
          " to permit unconditional release waivers.",
      },
    ],
  };
}

export function canRecoverDFARelease(
  universe: GMUniverse,
  teamId: number,
  recordId: string
): boolean {
  return prepareDFAReleaseRecovery(
    universe, teamId, recordId
  ) !== universe;
}
