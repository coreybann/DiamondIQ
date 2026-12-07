import type {
  GMPlateAppearanceOutcome,
} from "./playerPerformanceProfiles";

export type GMBaseOutState = {
  outs: number;
  bases: [
    number | null,
    number | null,
    number | null
  ];
};

export type GMPlateAppearanceResult = {
  state: GMBaseOutState;
  runsScored: number;
  scoringPlayerIds: number[];
  runsBattedIn: number;
  inningComplete: boolean;
};

export function createEmptyBaseOutState(): GMBaseOutState {
  return {
    outs: 0,
    bases: [null, null, null],
  };
}

export function applyPlateAppearanceOutcome(
  state: GMBaseOutState,
  batterId: number,
  outcome: GMPlateAppearanceOutcome
): GMPlateAppearanceResult {
  if (
    !Number.isInteger(state.outs) ||
    state.outs < 0 ||
    state.outs >= 3
  ) {
    throw new Error("Invalid base-out state.");
  }

  if (!Number.isSafeInteger(batterId) || batterId <= 0) {
    throw new Error("Invalid batter ID.");
  }

  if (state.bases.length !== 3) {
    throw new Error("Invalid base configuration.");
  }

  const runners = state.bases.filter(
    (id): id is number => id !== null
  );

  if (
    runners.some(id =>
      !Number.isSafeInteger(id) || id <= 0
    ) ||
    new Set(runners).size !== runners.length ||
    runners.includes(batterId)
  ) {
    throw new Error("Invalid baserunners.");
  }

  const bases: GMBaseOutState["bases"] = [
    ...state.bases,
  ];

  let outs = state.outs;

  const scoringPlayerIds: number[] = [];

  function score(playerId: number | null) {
    if (playerId !== null) {
      scoringPlayerIds.push(playerId);
    }
  }

  switch (outcome) {
    case "strikeout":
    case "ball-in-play-out":
      outs++;
      break;

    case "walk":
    case "hit-by-pitch":
      if (bases[0] !== null) {
        if (bases[1] !== null) {
          score(bases[2]);
          bases[2] = bases[1];
        }

        bases[1] = bases[0];
      }

      bases[0] = batterId;
      break;

    case "single":
      score(bases[2]);
      bases[2] = bases[1];
      bases[1] = bases[0];
      bases[0] = batterId;
      break;

    case "double":
      score(bases[2]);
      score(bases[1]);
      bases[2] = bases[0];
      bases[1] = batterId;
      bases[0] = null;
      break;

    case "triple":
      score(bases[2]);
      score(bases[1]);
      score(bases[0]);

      bases[0] = null;
      bases[1] = null;
      bases[2] = batterId;
      break;

    case "home-run":
      score(bases[2]);
      score(bases[1]);
      score(bases[0]);
      score(batterId);

      bases[0] = null;
      bases[1] = null;
      bases[2] = null;
      break;

    default:
      throw new Error("Unknown plate appearance outcome.");
  }

  return {
    state: {
      outs,
      bases,
    },
    runsScored: scoringPlayerIds.length,
    scoringPlayerIds,
    runsBattedIn: scoringPlayerIds.length,
    inningComplete: outs === 3,
  };
}
