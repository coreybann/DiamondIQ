import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMAmateurProspect,
  GMAmateurBackground,
} from "./amateurDraftTypes";

import {
  initializeAmateurDraft,
} from "./initializeAmateurDraft";

import {
  evaluateDraftEligibility,
} from "./amateurDraftRules";

import {
  createSimulationRandom,
  sampleWeightedOutcome,
} from "./simulationRandom";

export const DEFAULT_DRAFT_CLASS_SIZE = 900;

const FIRST_NAMES = [
  "James", "Michael", "Daniel", "Matthew",
  "Jacob", "Ethan", "Noah", "Lucas",
  "Benjamin", "Alexander", "Jackson", "Henry",
  "Samuel", "Owen", "Jack", "Ryan",
  "Nathan", "Cameron", "Tyler", "Dylan",
  "Mason", "Logan", "Cole", "Caleb",
  "Evan", "Brandon", "Austin", "Connor",
  "Adrian", "Julian", "Gabriel", "Carlos",
  "Luis", "Miguel", "Diego", "Mateo",
  "Anthony", "Jordan", "Isaiah", "Elijah",
  "Dominic", "Chase", "Blake", "Hunter",
  "Grant", "Nolan", "Bryce", "Miles",
  "Marcus", "Xavier", "Christian", "Isaac",
  "Aaron", "Luke", "Thomas", "William",
  "Carter", "Grayson", "Cooper", "Max",
];

const LAST_NAMES = [
  "Anderson", "Bennett", "Brooks", "Campbell",
  "Carter", "Clark", "Coleman", "Collins",
  "Cooper", "Davis", "Edwards", "Evans",
  "Fisher", "Foster", "Garcia", "Gonzalez",
  "Gray", "Green", "Hall", "Harris",
  "Hayes", "Hernandez", "Hill", "Howard",
  "Jackson", "Johnson", "Jones", "Kelly",
  "King", "Lee", "Lewis", "Lopez",
  "Martin", "Martinez", "Miller", "Mitchell",
  "Moore", "Morgan", "Nelson", "Parker",
  "Perez", "Phillips", "Ramirez", "Reed",
  "Rivera", "Roberts", "Robinson", "Rodriguez",
  "Ross", "Russell", "Sanchez", "Scott",
  "Smith", "Taylor", "Thomas", "Thompson",
  "Torres", "Turner", "Walker", "Williams",
  "Wilson", "Wright", "Young", "Stewart",
  "Murphy", "Bailey", "Cruz", "Flores",
  "Morales", "Ortiz", "Ramos", "Vargas",
];

function clampRating(value: number): number {
  return Math.round(
    Math.max(20, Math.min(80, value)) * 10
  ) / 10;
}

export function generateAmateurDraftClass(
  universe: GMUniverse,
  franchiseSeed: string,
  classSize = DEFAULT_DRAFT_CLASS_SIZE
): GMUniverse {
  if (!franchiseSeed.trim()) {
    throw new Error("Missing draft franchise seed.");
  }

  if (
    !Number.isSafeInteger(classSize) ||
    classSize < 600 ||
    classSize > 2000
  ) {
    throw new Error("Invalid amateur draft class size.");
  }

  const current = initializeAmateurDraft(universe);
  const draft = current.amateurDraft!;

  if (draft.prospects.length > 0) {
    return current;
  }

  if (
    draft.status !== "scheduled" &&
    draft.status !== "scouting"
  ) {
    throw new Error(
      "Draft class must be generated before selections."
    );
  }

  if (
    draft.draftStartDate !== null &&
    current.currentDate >= draft.draftStartDate
  ) {
    throw new Error("Draft class generation deadline passed.");
  }

  const random = createSimulationRandom(
    JSON.stringify([
      franchiseSeed,
      "amateur-draft-class",
      current.season,
    ])
  );

  const prospects: GMAmateurProspect[] = [];

  const usedNames = new Set(
    current.players.map(player =>
      player.name.trim().toLowerCase()
    )
  );

  for (let index = 0; index < classSize; index++) {
    const background =
      sampleWeightedOutcome<GMAmateurBackground>(
        [
          { value: "high-school", weight: 25 },
          { value: "junior-college", weight: 10 },
          { value: "four-year-college", weight: 65 },
        ],
        random
      );

    const age =
      background === "high-school"
        ? 17 + Math.floor(random() * 3)
        : background === "junior-college"
          ? 18 + Math.floor(random() * 4)
          : 21 + Math.floor(random() * 3);

    const eligibility = evaluateDraftEligibility({
      draftSeason: current.season,
      age,
      background,
      residenceCountry: "US",
      highSchoolGraduated: true,
      enrolledInFourYearCollege:
        background === "four-year-college",
      completedCollegeYears:
        background === "four-year-college"
          ? 3
          : background === "junior-college"
            ? 1
            : 0,
      turns21Within45DaysOfDraft: false,
      previouslySignedProfessionalContract: false,
    });

    if (!eligibility.eligible) {
      throw new Error(
        "Generated prospect is not draft eligible."
      );
    }

    const position = sampleWeightedOutcome<string>(
      [
        { value: "SP", weight: 30 },
        { value: "RP", weight: 18 },
        { value: "C", weight: 8 },
        { value: "1B", weight: 5 },
        { value: "2B", weight: 7 },
        { value: "3B", weight: 7 },
        { value: "SS", weight: 10 },
        { value: "LF", weight: 4 },
        { value: "CF", weight: 7 },
        { value: "RF", weight: 4 },
      ],
      random
    );

    const tier = random();

    let potential: number;

    if (tier < 0.01) {
      potential = 70 + random() * 10;
    } else if (tier < 0.05) {
      potential = 60 + random() * 10;
    } else if (tier < 0.18) {
      potential = 50 + random() * 10;
    } else if (tier < 0.45) {
      potential = 40 + random() * 10;
    } else {
      potential = 25 + random() * 15;
    }

    const developmentGap =
      background === "high-school"
        ? 18 + random() * 12
        : background === "junior-college"
          ? 13 + random() * 12
          : 8 + random() * 12;

    const potentialTalent = clampRating(potential);

    const currentTalent = clampRating(
      potentialTalent - developmentGap
    );

    const throws: "L" | "R" =
      ["C", "2B", "3B", "SS"].includes(position)
        ? "R"
        : random() < 0.25
          ? "L"
          : "R";

    const battingDraw = random();

    const bats: "L" | "R" | "S" =
      battingDraw < 0.08
        ? "S"
        : battingDraw < 0.38
          ? "L"
          : "R";

    let name = "";
    let attempts = 0;

    do {
      const first = FIRST_NAMES[
        Math.floor(random() * FIRST_NAMES.length)
      ];

      const last = LAST_NAMES[
        Math.floor(random() * LAST_NAMES.length)
      ];

      name = first + " " + last;
      attempts++;

      if (attempts > 1000) {
        throw new Error(
          "Unable to generate unique amateur prospect name."
        );
      }
    } while (usedNames.has(name.toLowerCase()));

    usedNames.add(name.toLowerCase());

    prospects.push({
      id: `amateur-${current.season}-${index + 1}`,
      draftSeason: current.season,
      name,
      age,
      position,
      bats,
      throws,
      background,
      currentTalent,
      potentialTalent,
      status: "available",
      draftedByTeamId: null,
      signedPlayerId: null,
    });
  }

  return {
    ...current,
    amateurDraft: {
      ...draft,
      prospects,
    },
  };
}
