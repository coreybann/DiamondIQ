import { hasActiveRuleFiveRestriction } from "./processRuleFiveRosterObligations";
import { evaluateMinorLeagueOptionEligibility } from "./evaluateMinorLeagueOptionEligibility";
import type { GMUniverse } from "./universeTypes";
import { evaluateMinorLeagueAssignmentEligibility } from "./evaluateMinorLeagueAssignmentEligibility";
import { validateUniverseRosters } from "./validateUniverseRosters";

export type MinorLeagueAssignmentAuthorization = {
  optionAvailable: boolean;
  playerConsentGranted?: boolean;
};

export function assignPlayerToMinorLeagues(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  authorization: MinorLeagueAssignmentAuthorization
): GMUniverse {

  if (
    hasActiveRuleFiveRestriction(
      universe,
      playerId
    )
  ) {
    throw new Error(
      "Rule 5 players cannot be assigned to the minor leagues until their roster obligations are resolved."
    );
  }

  validateUniverseRosters(
    universe.teams,
    universe.players
  );

  const eligibility =
    evaluateMinorLeagueAssignmentEligibility(
      universe,
      teamId,
      playerId
    );

  if (!eligibility.eligible) {
    throw new Error(eligibility.reason);
  }

  if (eligibility.serviceTimeKnown !== true) {
    throw new Error(
      "Player service time requires verification."
    );
  }

  if (authorization.optionAvailable !== true) {
    throw new Error(
      "Player does not have a verified available minor league option."
    );
  }

  if (
    eligibility.requiresConsent === true &&
    authorization.playerConsentGranted !== true
  ) {
    throw new Error(
      "Player consent is required for this assignment."
    );
  }

  const optionEligibility =
    evaluateMinorLeagueOptionEligibility(
      universe,
      teamId,
      playerId,
      authorization.playerConsentGranted === true
    );

  if (!optionEligibility.eligible) {
    throw new Error(optionEligibility.reason);
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  )!;

  const team = universe.teams.find(
    entry => entry.id === teamId
  )!;

  const updated: GMUniverse = {
    ...universe,
    players: universe.players.map(entry =>
      entry.id === playerId
        ? {
            ...entry,
            rosterStatus: "minor-league" as const,
            onActiveRoster: false,
            minorLeagueOptions: {
              ...entry.minorLeagueOptions!,
              optionalAssignmentsThisSeason:
                entry.minorLeagueOptions!
                  .optionalAssignmentsThisSeason + 1,
              lastOptionalAssignmentDate:
                universe.currentDate,
              lastRecallDate: null,
              lastAccountedAssignmentDate:
                universe.currentDate,
            },
          }
        : entry
    ),
    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [teamId],
        playerIds: [playerId],
        description:
          `${team.name} optioned ${player.name} ` +
          `to the minor leagues.`,
      },
    ],
  };

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  return updated;
}
