import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type { GMUniverse } from "./universeTypes";

import {
  evaluateMinorLeagueContractEligibility,
} from "./evaluateMinorLeagueContractEligibility";

import {
  evaluateMinorLeagueContractDecision,
} from "./evaluateMinorLeagueContractDecision";

import {
  executeMinorLeagueSigning,
} from "./executeMinorLeagueSigning";

export function runAIMinorLeagueSignings(
  universe: GMUniverse,
  humanTeamId: number,
  minimumMajorLeagueSalaryMillions: number,
  maximumSignings = 3
): {
  universe: GMUniverse;
  signings: number;
} {
  if (!universe.teams.some(team => team.id === humanTeamId)) {
    throw new Error("Unknown human-controlled organization.");
  }

  if (
    !Number.isFinite(minimumMajorLeagueSalaryMillions) ||
    minimumMajorLeagueSalaryMillions <= 0
  ) {
    throw new Error("Invalid MLB minimum salary.");
  }

  if (
    !Number.isSafeInteger(maximumSignings) ||
    maximumSignings < 0
  ) {
    throw new Error("Invalid signing limit.");
  }

  let updated = universe;
  let signings = 0;

  const candidates = universe.players
    .filter(player =>
      player.organizationId === null &&
      player.rosterStatus === "free-agent" &&
      (
        player.salaryMillions === null ||
        player.salaryMillions <=
          minimumMajorLeagueSalaryMillions * 1.5
      )
    )
    .sort((a, b) =>
      (b.age ?? 0) - (a.age ?? 0) ||
      a.id - b.id
    );

  const signedTeams = new Set<number>();

  for (const candidate of candidates) {
    if (signings >= maximumSignings) break;

    if (
      updated.contractOffers?.some(
        offer => offer.playerId === candidate.id
      )
    ) continue;

    const organizations = updated.teams
      .filter(team =>
        isManagementActionAuthorized(updated, humanTeamId, team.id, "minorLeagueSignings", "ai") &&
        !signedTeams.has(team.id)
      )
      .map(team => {
        const depth = updated.players.filter(
          player =>
            player.organizationId === team.id &&
            player.rosterStatus === "minor-league" &&
            player.position === candidate.position
        ).length;

        const minorContracts = updated.players.filter(
          player =>
            player.organizationId === team.id &&
            player.minorLeagueContract?.status === "active"
        ).length;

        return { team, depth, minorContracts };
      })
      .filter(entry => entry.minorContracts < 15)
      .sort((a, b) =>
        a.depth - b.depth ||
        a.minorContracts - b.minorContracts ||
        a.team.id - b.team.id
      );

    for (const entry of organizations) {
      const eligibility =
        evaluateMinorLeagueContractEligibility(
          updated,
          candidate.id,
          entry.team.id
        );

      if (!eligibility.eligible) continue;

      const offer = {
        playerId: candidate.id,
        teamId: entry.team.id,
        minorLeagueSalaryMillions: 0.08,
        majorLeagueSalaryMillions:
          minimumMajorLeagueSalaryMillions,
        nonRosterInvitation: true,
      };

      const context = {
        minimumMajorLeagueSalaryMillions,
        expectedMajorLeagueSalaryMillions:
          candidate.salaryMillions,
        competingMajorLeagueOffer: false,
      };

      const decision =
        evaluateMinorLeagueContractDecision(
          updated,
          offer,
          context
        );

      if (decision.decision !== "accept") continue;

      updated = executeMinorLeagueSigning(
        updated,
        offer,
        context
      );

      signedTeams.add(entry.team.id);
      signings++;
      break;
    }
  }

  return { universe: updated, signings };
}
