import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMCareerContractRecord,
} from "./playerCareerHistoryTypes";

import {
  initializePlayerCareerHistory,
} from "./initializePlayerCareerHistory";

function validateMoney(
  value: number | null
): void {
  if (
    value !== null &&
    (!Number.isFinite(value) || value < 0)
  ) {
    throw new Error(
      "Invalid career contract financial value."
    );
  }
}

function validateContract(
  record: GMCareerContractRecord,
  knownTeams: ReadonlySet<number>
): void {
  if (!knownTeams.has(record.teamId)) {
    throw new Error(
      "Unknown career contract organization."
    );
  }

  if (
    !Number.isSafeInteger(record.startSeason) ||
    record.startSeason <= 0 ||
    (
      record.endSeason !== null &&
      (
        !Number.isSafeInteger(record.endSeason) ||
        record.endSeason < record.startSeason
      )
    )
  ) {
    throw new Error(
      "Invalid career contract season range."
    );
  }

  validateMoney(record.annualSalaryMillions);
  validateMoney(record.guaranteedValueMillions);
}

export function updateCareerContractHistory(
  universe: GMUniverse
): GMUniverse {
  const initialized =
    initializePlayerCareerHistory(universe);

  const updated = structuredClone(initialized);
  const history = updated.playerCareerHistory!;

  const careers = new Map(
    history.players.map(record => [
      record.identity.playerId,
      record,
    ])
  );

  const knownTeams = new Set(
    updated.teams.map(team => team.id)
  );

  let changed = false;

  for (const player of updated.players) {
    const career = careers.get(player.id)!;

    const candidates: GMCareerContractRecord[] = [];

    const terms = player.contractTerms;
    const minor = player.minorLeagueContract;

    if (terms && player.organizationId !== null) {
      if (
        !Number.isSafeInteger(terms.guaranteedYears) ||
        terms.guaranteedYears <= 0
      ) {
        throw new Error(
          "Invalid guaranteed contract years."
        );
      }

      validateMoney(terms.annualSalaryMillions);

      candidates.push({
        id: [
          "major",
          player.id,
          terms.signedDate,
          terms.startSeason,
          terms.endSeason,
          terms.guaranteedYears,
          terms.annualSalaryMillions,
        ].join(":"),
        teamId: player.organizationId,
        signedDate: terms.signedDate,
        startSeason: terms.startSeason,
        endSeason: terms.endSeason,
        guaranteedValueMillions:
          Math.round(
            terms.annualSalaryMillions *
            terms.guaranteedYears *
            1000000
          ) / 1000000,
        annualSalaryMillions:
          terms.annualSalaryMillions,
        contractType: "major-league",
        source:
          terms.source === "sourced"
            ? "historical"
            : "simulated",
      });
    }

    if (minor) {
      candidates.push({
        id: [
          "minor",
          player.id,
          minor.teamId,
          minor.signedDate,
          minor.startSeason,
          minor.endSeason,
          minor.minorLeagueSalaryMillions,
        ].join(":"),
        teamId: minor.teamId,
        signedDate: minor.signedDate,
        startSeason: minor.startSeason,
        endSeason: minor.endSeason,
        guaranteedValueMillions: null,
        annualSalaryMillions:
          minor.minorLeagueSalaryMillions,
        contractType: "minor-league",
        source: "simulated",
      });
    }

    if (
      !terms &&
      (!minor || minor.status !== "active") &&
      player.organizationId !== null &&
      player.salaryMillions !== null &&
      (
        player.salaryType === "listed" ||
        player.salaryType === "simulated"
      )
    ) {
      candidates.push({
        id: [
          "salary",
          player.id,
          player.organizationId,
          updated.season,
          player.salaryMillions,
        ].join(":"),
        teamId: player.organizationId,
        signedDate: null,
        startSeason: updated.season,
        endSeason: null,
        guaranteedValueMillions: null,
        annualSalaryMillions:
          player.salaryMillions,
        contractType:
          player.onFortyMan
            ? "major-league"
            : "unknown",
        source:
          player.salaryType === "listed"
            ? "historical"
            : "simulated",
      });
    }

    for (const candidate of candidates) {
      validateContract(candidate, knownTeams);

      if (
        candidate.signedDate !== null &&
        candidate.signedDate > updated.currentDate
      ) {
        throw new Error(
          "Future career contract signing date."
        );
      }

      const existing = career.contracts.find(
        record => record.id === candidate.id
      );

      if (existing) continue;

      career.contracts.push(candidate);

      career.contracts.sort(
        (a, b) =>
          a.startSeason - b.startSeason ||
          (a.signedDate ?? "").localeCompare(
            b.signedDate ?? ""
          ) ||
          a.id.localeCompare(b.id)
      );

      career.lastUpdatedDate =
        updated.currentDate;

      changed = true;
    }

    if (
      candidates.length > 0 &&
      !career.earnings.some(
        record => record.season === updated.season
      )
    ) {
      career.earnings.push({
        season: updated.season,
        salaryEarnedMillions: null,
        bonusesEarnedMillions: null,
        source: "simulated",
      });

      career.earnings.sort(
        (a, b) => a.season - b.season
      );

      career.lastUpdatedDate =
        updated.currentDate;

      changed = true;
    }
  }

  if (!changed) return initialized;

  history.lastUpdatedDate = updated.currentDate;

  return updated;
}

export function calculateRecordedCareerEarnings(
  career: import("./playerCareerHistoryTypes")
    .GMPlayerCareerRecord
): {
  recordedSeasons: number;
  knownSalaryMillions: number | null;
  knownBonusesMillions: number | null;
  totalEarningsMillions: number | null;
  complete: boolean;
} {
  const seen = new Set<number>();

  let salary = 0;
  let bonuses = 0;
  let salaryComplete = career.earnings.length > 0;
  let bonusesComplete = career.earnings.length > 0;

  for (const record of career.earnings) {
    if (
      !Number.isSafeInteger(record.season) ||
      record.season <= 0 ||
      seen.has(record.season)
    ) {
      throw new Error(
        "Invalid or duplicate career earnings season."
      );
    }

    seen.add(record.season);

    validateMoney(record.salaryEarnedMillions);
    validateMoney(record.bonusesEarnedMillions);

    if (record.salaryEarnedMillions === null) {
      salaryComplete = false;
    } else {
      salary += record.salaryEarnedMillions;
    }

    if (record.bonusesEarnedMillions === null) {
      bonusesComplete = false;
    } else {
      bonuses += record.bonusesEarnedMillions;
    }
  }

  const round = (value: number) =>
    Math.round(value * 1000000) / 1000000;

  return {
    recordedSeasons: career.earnings.length,
    knownSalaryMillions:
      salaryComplete ? round(salary) : null,
    knownBonusesMillions:
      bonusesComplete ? round(bonuses) : null,
    totalEarningsMillions:
      salaryComplete && bonusesComplete
        ? round(salary + bonuses)
        : null,
    complete: salaryComplete && bonusesComplete,
  };
}
