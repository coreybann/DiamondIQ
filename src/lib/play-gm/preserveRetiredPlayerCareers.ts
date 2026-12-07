import type {
  GMUniverse,
} from "./universeTypes";

import {
  createPlayerCareerRecord,
  initializePlayerCareerHistory,
} from "./initializePlayerCareerHistory";

export function preserveRetiredPlayerCareers(
  universe: GMUniverse
): GMUniverse {
  const initialized =
    initializePlayerCareerHistory(universe);

  const retirements =
    initialized.retirementHistory?.records ?? [];

  if (retirements.length === 0) {
    return initialized;
  }

  const updated = structuredClone(initialized);
  const history = updated.playerCareerHistory!;

  const activePlayerIds = new Set(
    updated.players.map(player => player.id)
  );

  const careers = new Map(
    history.players.map(record => [
      record.identity.playerId,
      record,
    ])
  );

  const seen = new Set<number>();

  let changed = false;

  for (const retirement of retirements) {
    if (
      !Number.isSafeInteger(retirement.playerId) ||
      retirement.playerId <= 0 ||
      seen.has(retirement.playerId)
    ) {
      throw new Error(
        "Invalid or duplicate retirement record."
      );
    }

    seen.add(retirement.playerId);

    if (
      retirement.playerSnapshot.id !==
      retirement.playerId
    ) {
      throw new Error(
        "Retirement player snapshot mismatch."
      );
    }

    if (
      activePlayerIds.has(retirement.playerId)
    ) {
      throw new Error(
        "Retired player remains in active universe."
      );
    }

    const date = retirement.retirementDate;

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      date > updated.currentDate
    ) {
      throw new Error(
        "Invalid career retirement date."
      );
    }

    if (
      !Number.isSafeInteger(retirement.season) ||
      retirement.season <= 0 ||
      retirement.season > updated.season
    ) {
      throw new Error(
        "Invalid career retirement season."
      );
    }

    let career = careers.get(
      retirement.playerId
    );

    if (!career) {
      career = createPlayerCareerRecord(
        retirement.playerSnapshot,
        date
      );

      history.players.push(career);

      careers.set(
        retirement.playerId,
        career
      );

      changed = true;
    }

    if (career.status === "retired") {
      if (career.retirementDate !== date) {
        throw new Error(
          "Conflicting career retirement date."
        );
      }

      continue;
    }

    for (const organization of career.organizations) {
      if (organization.departedDate !== null) {
        continue;
      }

      if (
        organization.joinedDate !== null &&
        organization.joinedDate > date
      ) {
        throw new Error(
          "Retirement precedes organization tenure."
        );
      }

      organization.departedDate = date;
    }

    career.status = "retired";
    career.retirementDate = date;
    career.lastUpdatedDate = updated.currentDate;

    const milestoneId =
      "career:" +
      retirement.playerId +
      ":retirement";

    if (
      !career.milestones.some(
        item => item.id === milestoneId
      )
    ) {
      career.milestones.push({
        id: milestoneId,
        date,
        season: retirement.season,
        category: "retirement",
        description: "Retired from professional baseball",
        value: retirement.finalAge,
      });
    }

    career.milestones.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.id.localeCompare(b.id)
    );

    changed = true;
  }

  if (!changed) return initialized;

  history.players.sort(
    (a, b) =>
      a.identity.playerId -
      b.identity.playerId
  );

  history.lastUpdatedDate = updated.currentDate;

  return updated;
}
