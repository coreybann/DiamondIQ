import type { GMUniverse } from "./universeTypes";

export type GMSpringTrainingEvaluation = {
  playerId: number;
  teamId: number;
  name: string;
  position: string;
  age: number | null;
  projectedWar: number | null;
  prospectScore: number | null;
  evaluationScore: number | null;
  onFortyMan: boolean;
  onActiveRoster: boolean;
  recommendation:
    | "strong-candidate"
    | "roster-competition"
    | "minor-league-candidate"
    | "requires-review";
};

export function evaluateSpringTrainingPlayers(
  universe: GMUniverse,
  teamId: number,
  projections: ReadonlyMap<number, {
    projectedWar: number;
  }>
): GMSpringTrainingEvaluation[] {
  const spring = universe.springTraining;

  if (
    !spring ||
    spring.season !== universe.season
  ) {
    return [];
  }

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  const camp = spring.camps.find(
    entry => entry.teamId === teamId
  );

  if (!team || !camp) {
    throw new Error("Invalid spring training organization.");
  }

  const players = new Map(
    universe.players.map(player => [player.id, player])
  );

  const evaluations: GMSpringTrainingEvaluation[] = [];

  for (const entry of camp.roster) {
    if (
      entry.status !== "in-camp" &&
      entry.status !== "invited"
    ) {
      continue;
    }

    const player = players.get(entry.playerId);

    if (
      !player ||
      player.organizationId !== teamId ||
      entry.teamId !== teamId ||
      !team.playerIds.includes(player.id) ||
      player.rosterStatus === "free-agent" ||
      player.rosterStatus === "designated-for-assignment" ||
      (universe.dfaRecords ?? []).some(
        record =>
          record.playerId === player.id &&
          record.resolvedDate === null
      )
    ) {
      continue;
    }

    const war = projections.get(player.id)?.projectedWar;

    const projectedWar =
      typeof war === "number" && Number.isFinite(war)
        ? war
        : null;

    const prospect = player.prospectProjectionScore;

    const prospectScore =
      typeof prospect === "number" && Number.isFinite(prospect)
        ? prospect
        : null;

    const evaluationScore =
      projectedWar === null
        ? null
        : Number((projectedWar * 10).toFixed(2));

    let recommendation:
      GMSpringTrainingEvaluation["recommendation"] =
        "requires-review";

    if (
      player.rosterStatus !== "injured" &&
      projectedWar !== null
    ) {
      recommendation =
        projectedWar >= 1.5
          ? "strong-candidate"
          : projectedWar >= 0
            ? "roster-competition"
            : "minor-league-candidate";
    }

    evaluations.push({
      playerId: player.id,
      teamId,
      name: player.name,
      position: player.position,
      age: player.age,
      projectedWar,
      prospectScore,
      evaluationScore,
      onFortyMan: player.onFortyMan,
      onActiveRoster: player.onActiveRoster,
      recommendation,
    });
  }

  return evaluations.sort((a, b) =>
    (b.evaluationScore ?? -Infinity) -
    (a.evaluationScore ?? -Infinity) ||
    (b.prospectScore ?? -Infinity) -
    (a.prospectScore ?? -Infinity) ||
    a.playerId - b.playerId
  );
}
