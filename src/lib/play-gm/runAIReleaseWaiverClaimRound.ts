import type { GMUniverse } from "./universeTypes";
import { validateReleaseWaiverClaim } from "./validateReleaseWaiverClaim";
import { submitReleaseWaiverClaim } from "./submitReleaseWaiverClaim";

export function runAIReleaseWaiverClaimRound(
  universe: GMUniverse,
  humanTeamId: number
) {
  if (
    universe.teams.filter(
      team => team.id === humanTeamId
    ).length !== 1
  ) {
    throw new Error("Invalid human-controlled team.");
  }

  let current = universe;

  const results: {
    recordId: string;
    teamId: number;
    status: "claimed" | "execution-error";
    reason: string | null;
  }[] = [];

  const records = (universe.releaseWaiverRecords ?? [])
    .filter(record =>
      record.status === "on-release-waivers" &&
      universe.currentDate >= record.waiverStartDate &&
      universe.currentDate <= record.waiverDeadline
    )
    .sort((a, b) =>
      a.waiverDeadline.localeCompare(b.waiverDeadline) ||
      a.playerId - b.playerId
    );

  for (const record of records) {
    const player = current.players.find(
      entry => entry.id === record.playerId
    );

    if (!player) continue;

    // Conservative provisional AI policy:
    // avoid claiming unknown or projected contracts.
    if (
      player.salaryMillions === null ||
      !Number.isFinite(player.salaryMillions) ||
      player.salaryMillions < 0 ||
      (
        player.salaryType !== "listed" &&
        player.salaryType !== "simulated"
      ) ||
      player.age === null ||
      !Number.isFinite(player.age) ||
      !player.position
    ) {
      continue;
    }

    for (const team of current.teams) {
      if (
        team.id === humanTeamId ||
        team.id === record.originatingTeamId ||
        !team.payrollKnown
      ) {
        continue;
      }

      const validation = validateReleaseWaiverClaim(
        current,
        record.id,
        team.id
      );

      if (!validation.valid) continue;

      const roster = current.players.filter(
        entry =>
          entry.organizationId === team.id &&
          entry.onFortyMan
      );

      const pendingClaims = (
        [
          ...(current.releaseWaiverClaims ?? []),
          ...(current.waiverClaims ?? [])
        ]
      ).filter(claim =>
        claim.claimingTeamId === team.id &&
        (
          claim.status === "pending" ||
          claim.status === "selected"
        )
      );

      if (roster.length + pendingClaims.length >= 40) {
        continue;
      }

      const positionalDepth = roster.filter(
        entry => entry.position === player.position
      ).length;

      const pendingPositionalClaims = pendingClaims.filter(
        claim => current.players.some(
          entry =>
            entry.id === claim.playerId &&
            entry.position === player.position
        )
      ).length;

      const needsDepth =
        positionalDepth + pendingPositionalClaims < 2;

      const affordableDepth =
        player.salaryMillions <= 2 &&
        player.age <= 32;

      if (!needsDepth || !affordableDepth) continue;

      try {
        current = submitReleaseWaiverClaim(
          current,
          record.id,
          team.id
        );

        results.push({
          recordId: record.id,
          teamId: team.id,
          status: "claimed",
          reason: null,
        });
      } catch (error) {
        results.push({
          recordId: record.id,
          teamId: team.id,
          status: "execution-error",
          reason: error instanceof Error
            ? error.message
            : String(error),
        });
      }
    }
  }

  return {
    universe: current,
    results,
    summary: {
      claimsSubmitted: results.filter(
        result => result.status === "claimed"
      ).length,
      executionErrors: results.filter(
        result => result.status === "execution-error"
      ).length,
    },
  };
}
