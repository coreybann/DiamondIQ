import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMAmateurProspect,
  GMAmateurScoutingReport,
} from "./amateurDraftTypes";

import {
  createSimulationRandom,
} from "./simulationRandom";

export type GMAmateurScoutingOptions = {
  scoutingQuality: number;
  observationCount: number;
};

function clampRating(value: number): number {
  return Math.round(
    Math.max(20, Math.min(80, value)) * 10
  ) / 10;
}

export function calculateScoutingConfidence(
  prospect: GMAmateurProspect,
  options: GMAmateurScoutingOptions
): number {
  if (
    !Number.isFinite(options.scoutingQuality) ||
    options.scoutingQuality < 0 ||
    options.scoutingQuality > 100
  ) {
    throw new Error("Invalid scouting quality.");
  }

  if (
    !Number.isSafeInteger(options.observationCount) ||
    options.observationCount < 1 ||
    options.observationCount > 100
  ) {
    throw new Error("Invalid scouting observation count.");
  }

  const backgroundConfidence =
    prospect.background === "high-school"
      ? 30
      : prospect.background === "junior-college"
        ? 40
        : prospect.background === "four-year-college"
          ? 50
          : null;

  if (backgroundConfidence === null) {
    throw new Error("Invalid amateur prospect background.");
  }

  return Math.min(
    95,
    Math.round(
      backgroundConfidence +
      options.scoutingQuality * 0.25 +
      Math.log2(options.observationCount) * 8
    )
  );
}

export function evaluateAmateurProspect(
  universe: GMUniverse,
  prospectId: string,
  teamId: number,
  franchiseSeed: string,
  options: GMAmateurScoutingOptions = {
    scoutingQuality: 50,
    observationCount: 1,
  }
): GMAmateurScoutingReport {
  if (!franchiseSeed.trim()) {
    throw new Error("Missing scouting franchise seed.");
  }

  const draft = universe.amateurDraft;

  if (!draft || draft.season !== universe.season) {
    throw new Error("Current amateur draft unavailable.");
  }

  if (
    draft.status !== "scouting" &&
    draft.status !== "in-progress"
  ) {
    throw new Error("Amateur scouting is not active.");
  }

  if (!universe.teams.some(team => team.id === teamId)) {
    throw new Error("Unknown scouting organization.");
  }

  const prospect = draft.prospects.find(
    item => item.id === prospectId
  );

  if (!prospect) {
    throw new Error("Unknown amateur prospect.");
  }

  if (
    prospect.draftSeason !== draft.season ||
    prospect.status !== "available"
  ) {
    throw new Error("Prospect unavailable for scouting.");
  }

  const confidence =
    calculateScoutingConfidence(
      prospect,
      options
    );

  const current = prospect.currentTalent;
  const potential = prospect.potentialTalent;

  if (
    (current !== null &&
      (!Number.isFinite(current) ||
        current < 20 || current > 80)) ||
    (potential !== null &&
      (!Number.isFinite(potential) ||
        potential < 20 || potential > 80)) ||
    (current !== null &&
      potential !== null &&
      current > potential)
  ) {
    throw new Error("Invalid amateur talent ratings.");
  }

  const random = createSimulationRandom(
    JSON.stringify([
      franchiseSeed,
      "amateur-scouting",
      draft.season,
      prospect.id,
      teamId,
    ])
  );

  // Stable scouting bias prevents repeated evaluations
  // from rerolling a prospect's perceived talent.

  const currentBias = random() * 2 - 1;
  const potentialBias = random() * 2 - 1;

  const uncertainty = (100 - confidence) / 100;

  const currentEstimate =
    current === null
      ? null
      : clampRating(
          current +
          currentBias * 12 * uncertainty
        );

  let potentialEstimate =
    potential === null
      ? null
      : clampRating(
          potential +
          potentialBias * 20 * uncertainty
        );

  if (
    currentEstimate !== null &&
    potentialEstimate !== null
  ) {
    potentialEstimate = Math.max(
      currentEstimate,
      potentialEstimate
    );
  }

  const notes: string[] = [];

  if (confidence >= 85) {
    notes.push("High-confidence scouting evaluation.");
  } else if (confidence >= 65) {
    notes.push("Moderate-confidence scouting evaluation.");
  } else {
    notes.push("Limited scouting information; additional evaluation recommended.");
  }

  if (potentialEstimate !== null) {
    if (potentialEstimate >= 65) {
      notes.push("Projects as a high-upside prospect.");
    } else if (potentialEstimate >= 50) {
      notes.push("Projects as a potential major league contributor.");
    } else {
      notes.push("Long-term major league projection remains limited.");
    }
  }

  if (
    currentEstimate !== null &&
    potentialEstimate !== null &&
    potentialEstimate - currentEstimate >= 20
  ) {
    notes.push("Significant development required to reach projected potential.");
  }

  if (prospect.background === "high-school") {
    notes.push("Younger amateur with greater developmental uncertainty.");
  } else if (
    prospect.background === "four-year-college"
  ) {
    notes.push("More advanced amateur competition background.");
  }

  return {
    prospectId,
    teamId,
    evaluatedDate: universe.currentDate,
    currentTalentEstimate: currentEstimate,
    potentialTalentEstimate: potentialEstimate,
    confidence,
    notes,
  };
}
