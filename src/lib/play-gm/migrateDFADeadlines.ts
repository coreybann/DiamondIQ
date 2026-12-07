import { calculateWaiverDeadline } from "./calculateWaiverDeadline";
import type { GMUniverse } from "./universeTypes";
import { calculateDFADeadline } from "./calculateDFADeadline";

export function migrateDFADeadlines(
  universe: GMUniverse
) {
  let updatedRecords = 0;

  const records = (universe.dfaRecords ?? []).map(record => {
    const correctedDeadline = calculateDFADeadline(
      record.designationDate
    );

    if (record.resolutionDeadline === correctedDeadline) {
      return record;
    }

    const legacyDate = new Date(
      `${record.designationDate}T00:00:00Z`
    );

    legacyDate.setUTCDate(
      legacyDate.getUTCDate() + 7
    );

    const legacyDeadline =
      legacyDate.toISOString().slice(0, 10);

    // Preserve documented simulation recovery extensions.
    const recoveryTransaction = universe.transactions.some(
      transaction =>
        transaction.type === "roster-move" &&
        transaction.teamIds.includes(record.teamId) &&
        transaction.playerIds.includes(record.playerId) &&
        transaction.date >= record.designationDate &&
        transaction.date <= universe.currentDate &&
        transaction.description ===
          "Simulation DFA recovery: resolution deadline extended " +
          "from " + correctedDeadline + " to " +
          record.resolutionDeadline +
          " to permit unconditional release waivers." &&
        calculateWaiverDeadline(transaction.date) ===
          record.resolutionDeadline
    );

    const matchingRelease = (universe.releaseWaiverRecords ?? []).some(
      release =>
        release.dfaRecordId === record.id &&
        release.playerId === record.playerId &&
        release.waiverDeadline === record.resolutionDeadline
    );

    if (
      record.resolutionDeadline > correctedDeadline &&
      recoveryTransaction &&
      matchingRelease
    ) {
      return record;
    }

    if (record.resolutionDeadline !== legacyDeadline) {
      throw new Error(
        `Unrecognized DFA deadline for record ${record.id}.`
      );
    }

    updatedRecords++;

    return {
      ...record,
      resolutionDeadline: correctedDeadline,
    };
  });

  return {
    universe: updatedRecords === 0
      ? universe
      : {
          ...universe,
          dfaRecords: records,
        },
    migrated: updatedRecords > 0,
    updatedRecords,
  };
}
