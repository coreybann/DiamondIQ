import type {
  GMPlayer,
} from "./universeTypes";

import type {
  GMPlayerFatigue,
  GMPlayerInjury,
  GMInjuryCategory,
  GMInjurySeverity,
} from "./playerHealthTypes";

import {
  sampleWeightedOutcome,
  type GMSimulationRandom,
} from "./simulationRandom";

export type GMInjuryExposure = {
  plateAppearances: number;
  battersFaced: number;
};

type InjuryTemplate = {
  name: string;
  category: GMInjuryCategory;
  severity: GMInjurySeverity;
  minimumDays: number;
  maximumDays: number;
  weight: number;
};

const injuries: InjuryTemplate[] = [
  {
    name: "Muscle soreness",
    category: "muscle",
    severity: "minor",
    minimumDays: 1,
    maximumDays: 5,
    weight: 25,
  },
  {
    name: "Hamstring strain",
    category: "muscle",
    severity: "moderate",
    minimumDays: 10,
    maximumDays: 35,
    weight: 18,
  },
  {
    name: "Oblique strain",
    category: "muscle",
    severity: "moderate",
    minimumDays: 15,
    maximumDays: 45,
    weight: 12,
  },
  {
    name: "Ankle sprain",
    category: "joint",
    severity: "moderate",
    minimumDays: 7,
    maximumDays: 28,
    weight: 12,
  },
  {
    name: "Shoulder inflammation",
    category: "joint",
    severity: "moderate",
    minimumDays: 15,
    maximumDays: 45,
    weight: 10,
  },
  {
    name: "Forearm strain",
    category: "muscle",
    severity: "moderate",
    minimumDays: 15,
    maximumDays: 60,
    weight: 8,
  },
  {
    name: "Concussion",
    category: "concussion",
    severity: "moderate",
    minimumDays: 7,
    maximumDays: 30,
    weight: 4,
  },
  {
    name: "Fracture",
    category: "bone",
    severity: "severe",
    minimumDays: 35,
    maximumDays: 90,
    weight: 5,
  },
  {
    name: "Tendon injury",
    category: "tendon",
    severity: "severe",
    minimumDays: 60,
    maximumDays: 150,
    weight: 4,
  },
  {
    name: "Major ligament injury",
    category: "ligament",
    severity: "season-ending",
    minimumDays: 240,
    maximumDays: 450,
    weight: 2,
  },
];

function isPitcher(player: GMPlayer): boolean {
  return ["P", "SP", "RP", "CP"]
    .includes(player.position.toUpperCase());
}

function validateExposure(
  exposure: GMInjuryExposure
): void {
  for (const value of [
    exposure.plateAppearances,
    exposure.battersFaced,
  ]) {
    if (
      !Number.isSafeInteger(value) ||
      value < 0
    ) {
      throw new Error("Invalid injury exposure.");
    }
  }
}

export function calculatePlayerInjuryProbability(
  player: GMPlayer,
  fatigue: GMPlayerFatigue,
  exposure: GMInjuryExposure
): number {
  validateExposure(exposure);

  if (fatigue.playerId !== player.id) {
    throw new Error("Fatigue record belongs to another player.");
  }

  if (
    !Number.isFinite(fatigue.fatigue) ||
    fatigue.fatigue < 0 ||
    fatigue.fatigue > 100
  ) {
    throw new Error("Invalid fatigue level.");
  }

  if (
    player.organizationId === null ||
    ["injured", "free-agent", "designated-for-assignment"]
      .includes(player.rosterStatus)
  ) {
    return 0;
  }

  if (
    exposure.plateAppearances === 0 &&
    exposure.battersFaced === 0
  ) {
    return 0;
  }

  const pitcher = isPitcher(player);

  const age = player.age ?? 27;

  const baseProbability = pitcher
    ? 0.0035
    : 0.002;

  const ageMultiplier =
    1 + Math.max(0, age - 29) * 0.045;

  const fatigueMultiplier =
    1 + Math.pow(fatigue.fatigue / 100, 2) * 2;

  const workloadMultiplier = pitcher
    ? Math.max(0.35, exposure.battersFaced / 22)
    : Math.max(0.35, exposure.plateAppearances / 4);

  return Math.min(
    0.05,
    baseProbability *
    ageMultiplier *
    fatigueMultiplier *
    workloadMultiplier
  );
}

function draw(random: GMSimulationRandom): number {
  const value = random();

  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value >= 1
  ) {
    throw new Error("Invalid injury random draw.");
  }

  return value;
}

export function generatePlayerInjury(
  player: GMPlayer,
  fatigue: GMPlayerFatigue,
  exposure: GMInjuryExposure,
  date: string,
  random: GMSimulationRandom,
  existingInjuries: readonly GMPlayerInjury[] = []
): GMPlayerInjury | null {
  const parsed = new Date(date + "T00:00:00Z");

  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid injury date.");
  }

  if (
    existingInjuries.some(injury =>
      injury.playerId === player.id &&
      injury.status !== "recovered"
    )
  ) {
    return null;
  }

  const probability = calculatePlayerInjuryProbability(
    player,
    fatigue,
    exposure
  );

  if (
    probability === 0 ||
    player.organizationId === null ||
    draw(random) >= probability
  ) {
    return null;
  }

  const pitcher = isPitcher(player);

  const template = sampleWeightedOutcome(
    injuries.map(injury => ({
      value: injury,
      weight: injury.weight *
        (
          pitcher &&
          ["Shoulder inflammation", "Forearm strain",
           "Major ligament injury"].includes(injury.name)
            ? 2
            : 1
        ),
    })),
    random
  );

  const days = template.minimumDays + Math.floor(
    draw(random) *
    (template.maximumDays - template.minimumDays + 1)
  );

  const recovery = new Date(parsed);

  recovery.setUTCDate(
    recovery.getUTCDate() + days
  );

  return {
    id: "injury-" + player.id + "-" + date,
    playerId: player.id,
    teamIdAtInjury: player.organizationId,
    injuryName: template.name,
    category: template.category,
    severity: template.severity,
    injuryDate: date,
    estimatedRecoveryDate:
      recovery.toISOString().slice(0, 10),
    actualRecoveryDate: null,
    status: "active",
    source: "simulated",
  };
}
