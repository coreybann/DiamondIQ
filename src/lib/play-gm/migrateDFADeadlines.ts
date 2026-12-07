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
