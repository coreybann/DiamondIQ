export type GMSimulationRandom = () => number;

export function hashSimulationSeed(value: string): number {
  if (!value.trim()) {
    throw new Error("Simulation seed cannot be empty.");
  }

  let hash = 2166136261;

  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

export function createSimulationRandom(
  seed: number | string
): GMSimulationRandom {
  if (
    typeof seed === "number" &&
    (
      !Number.isSafeInteger(seed) ||
      seed < 0 ||
      seed > 4294967295
    )
  ) {
    throw new Error("Invalid numeric simulation seed.");
  }

  let state =
    typeof seed === "string"
      ? hashSimulationSeed(seed)
      : seed >>> 0;

  return () => {
    state = (state + 0x6D2B79F5) >>> 0;

    let value = state;

    value = Math.imul(
      value ^ (value >>> 15),
      value | 1
    );

    value ^= value + Math.imul(
      value ^ (value >>> 7),
      value | 61
    );

    return (
      (value ^ (value >>> 14)) >>> 0
    ) / 4294967296;
  };
}

export function createGameRandom(
  franchiseSeed: string,
  season: number,
  gameId: string
): GMSimulationRandom {
  if (!franchiseSeed.trim() || !gameId.trim()) {
    throw new Error("Game simulation requires valid identifiers.");
  }

  if (!Number.isInteger(season) || season < 1900) {
    throw new Error("Invalid simulation season.");
  }

  return createSimulationRandom(
    JSON.stringify([
      franchiseSeed,
      season,
      gameId,
    ])
  );
}

export function sampleWeightedOutcome<T>(
  outcomes: readonly {
    value: T;
    weight: number;
  }[],
  random: GMSimulationRandom
): T {
  if (outcomes.length === 0) {
    throw new Error("No simulation outcomes available.");
  }

  let total = 0;

  for (const outcome of outcomes) {
    if (
      !Number.isFinite(outcome.weight) ||
      outcome.weight < 0
    ) {
      throw new Error("Invalid outcome weight.");
    }

    total += outcome.weight;
  }

  if (!Number.isFinite(total) || total <= 0) {
    throw new Error("Outcome weights must have a positive total.");
  }

  const draw = random();

  if (!Number.isFinite(draw) || draw < 0 || draw >= 1) {
    throw new Error("Invalid random draw.");
  }

  let remaining = draw * total;

  for (const outcome of outcomes) {
    if (outcome.weight === 0) continue;

    remaining -= outcome.weight;

    if (remaining < 0) {
      return outcome.value;
    }
  }

  for (let i = outcomes.length - 1; i >= 0; i--) {
    if (outcomes[i].weight > 0) {
      return outcomes[i].value;
    }
  }

  throw new Error("Unable to select simulation outcome.");
}
