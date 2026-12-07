import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPlayerDevelopmentEvent,
  GMDevelopmentEventType,
} from "./playerDevelopmentTypes";

import {
  getDevelopmentStage,
} from "./initializePlayerDevelopment";

import {
  evaluateHitterDevelopment,
} from "./evaluateHitterDevelopment";

import {
  evaluatePitcherDevelopment,
} from "./evaluatePitcherDevelopment";

import {
  evaluateProspectDevelopment,
} from "./evaluateProspectDevelopment";

import {
  evaluateDevelopmentEvent,
} from "./evaluateDevelopmentEvent";

import {
  evaluateInjuryDevelopmentImpact,
} from "./evaluateInjuryDevelopmentImpact";

import {
  createSimulationRandom,
} from "./simulationRandom";

export type GMPlayerDevelopmentProcessingResult = {
  universe: GMUniverse;
  playerId: number;
  processed: boolean;
  talentChange: number;
  eventsCreated: number;
};

function parseDate(date: string): number {
  const timestamp = Date.parse(
    date + "T00:00:00Z"
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== date
  ) {
    throw new Error("Invalid development processing date.");
  }

  return timestamp;
}

export function processPlayerDevelopment(
  universe: GMUniverse,
  playerId: number,
  franchiseSeed: string
): GMPlayerDevelopmentProcessingResult {
  if (!franchiseSeed.trim()) {
    throw new Error("Missing development franchise seed.");
  }

  const development = universe.playerDevelopment;

  if (!development) {
    throw new Error("Player development not initialized.");
  }

  const player = universe.players.find(
    item => item.id === playerId
  );

  const record = development.records.find(
    item => item.playerId === playerId
  );

  if (!player || !record) {
    throw new Error("Unknown development player.");
  }

  const unchanged = {
    universe,
    playerId,
    processed: false,
    talentChange: 0,
    eventsCreated: 0,
  };

  const date = universe.currentDate;

  const previousDate =
    record.lastProcessedDate ??
    development.initializedDate;

  const elapsedDays = (
    parseDate(date) -
    parseDate(previousDate)
  ) / 86400000;

  if (elapsedDays < 0) {
    throw new Error("Development cannot process backward.");
  }

  if (
    record.currentTalent === null ||
    record.potentialTalent === null
  ) {
    return unchanged;
  }

  const originalTalent = record.currentTalent;

  let updated = {
    ...record,
    stage: getDevelopmentStage(player.age),
    processedInjuryIds: [
      ...(record.processedInjuryIds ?? []),
    ],
  };

  const events: GMPlayerDevelopmentEvent[] = [];

  function randomFor(label: string) {
    return createSimulationRandom(
      JSON.stringify([
        franchiseSeed,
        "player-development",
        playerId,
        previousDate,
        date,
        label,
      ])
    );
  }

  function addEvent(
    type: GMDevelopmentEventType,
    previousTalent: number,
    updatedTalent: number,
    description: string,
    suffix: string
  ) {
    events.push({
      id: JSON.stringify([
        "development",
        playerId,
        date,
        suffix,
      ]),
      playerId,
      season: universe.season,
      date,
      type,
      previousTalent,
      updatedTalent,
      description,
    });
  }

  if (elapsedDays > 0) {
    const progression =
      record.role === "pitcher"
        ? evaluatePitcherDevelopment(
            player,
            record,
            elapsedDays,
            randomFor("progression")
          )
        : evaluateHitterDevelopment(
            player,
            record,
            elapsedDays,
            randomFor("progression")
          );

    if (progression) {
      const adjustment =
        evaluateProspectDevelopment(
          player,
          record,
          progression.actualChange
        );

      const talent = Math.max(
        20,
        Math.min(
          record.potentialTalent,
          originalTalent +
          adjustment.adjustedChange
        )
      );

      updated.currentTalent = talent;

      if (talent !== originalTalent) {
        addEvent(
          talent > originalTalent
            ? "progression"
            : "regression",
          originalTalent,
          talent,
          `${player.name} experienced routine development.`,
          "routine"
        );
      }
    }

    const event = evaluateDevelopmentEvent(
      player,
      updated,
      elapsedDays,
      randomFor("major-event")
    );

    if (event) {
      updated.currentTalent =
        event.updatedTalent;

      updated.potentialTalent =
        event.updatedPotential;

      addEvent(
        event.type,
        event.previousTalent,
        event.updatedTalent,
        event.description,
        "major-event"
      );
    }
  }

  const processedInjuries = new Set(
    updated.processedInjuryIds
  );

  const injuries = (
    universe.playerHealth?.injuries ?? []
  )
    .filter(injury =>
      injury.playerId === playerId &&
      injury.status === "recovered" &&
      injury.actualRecoveryDate !== null &&
      injury.actualRecoveryDate <= date &&
      injury.actualRecoveryDate >=
        development.initializedDate
    )
    .sort((a, b) =>
      a.actualRecoveryDate!.localeCompare(
        b.actualRecoveryDate!
      ) || a.id.localeCompare(b.id)
    );

  let injuriesProcessed = 0;

  for (const injury of injuries) {
    if (processedInjuries.has(injury.id)) {
      continue;
    }

    const impact =
      evaluateInjuryDevelopmentImpact(
        player,
        updated,
        injury,
        createSimulationRandom(
          JSON.stringify([
            franchiseSeed,
            "injury-development",
            playerId,
            injury.id,
          ])
        )
      );

    processedInjuries.add(injury.id);
    injuriesProcessed++;

    if (!impact) continue;

    updated.currentTalent =
      impact.updatedTalent;

    updated.potentialTalent =
      impact.updatedPotential;

    addEvent(
      "injury-impact",
      impact.previousTalent,
      impact.updatedTalent,
      `${player.name} experienced lasting effects from ${injury.injuryName}.`,
      "injury-" + injury.id
    );
  }

  if (
    elapsedDays === 0 &&
    injuriesProcessed === 0
  ) {
    return unchanged;
  }

  updated.processedInjuryIds = [
    ...processedInjuries,
  ];

  updated.lastProcessedDate = date;

  updated.careerPeakTalent = Math.max(
    record.careerPeakTalent ?? originalTalent,
    originalTalent,
    updated.currentTalent!,
    ...events.map(event => event.updatedTalent)
  );

  const existingEventIds = new Set(
    development.events.map(event => event.id)
  );

  for (const event of events) {
    if (existingEventIds.has(event.id)) {
      throw new Error("Duplicate development event.");
    }

    existingEventIds.add(event.id);
  }

  return {
    universe: {
      ...universe,
      playerDevelopment: {
        ...development,
        records: development.records.map(
          item =>
            item.playerId === playerId
              ? updated
              : item
        ),
        events: [
          ...development.events,
          ...events,
        ],
      },
    },
    playerId,
    processed: true,
    talentChange:
      updated.currentTalent! - originalTalent,
    eventsCreated: events.length,
  };
}
