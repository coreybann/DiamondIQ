import type { GMUniverse } from "./universeTypes";
import { inviteSpringTrainingPlayer } from "./inviteSpringTrainingPlayer";

export function runAISpringTrainingInvitations(
  universe: GMUniverse,
  humanTeamId: number,
  projections: ReadonlyMap<number, {
    projectedWar: number;
  }>
) {
  let current = universe;

  const summary = {
    teamsProcessed: 0,
    invitationsCreated: 0,
    pitchersInvited: 0,
    positionPlayersInvited: 0,
  };

  const spring = universe.springTraining;

  if (
    !spring ||
    spring.season !== universe.season ||
    spring.status === "completed" ||
    universe.currentDate >= spring.endDate
  ) {
    return { universe: current, summary };
  }

  if (!universe.teams.some(team => team.id === humanTeamId)) {
    throw new Error("Invalid human-controlled organization.");
  }

  const isPitcher = (position: string) =>
    ["P", "SP", "RP", "CP"].includes(position.toUpperCase());

  const pendingDFA = new Set(
    (universe.dfaRecords ?? [])
      .filter(record => record.resolvedDate === null)
      .map(record => record.playerId)
  );

  for (const team of universe.teams) {
    if (team.id === humanTeamId) continue;

    const camp = current.springTraining?.camps.find(
      entry => entry.teamId === team.id
    );

    if (!camp || camp.openingDayRosterFinalized) continue;

    summary.teamsProcessed++;

    const invited = new Set(
      camp.roster.map(entry => entry.playerId)
    );

    const existingInvitations = camp.roster.filter(
      entry => entry.invitationType === "non-roster"
    ).length;

    const availableSlots = Math.max(
      0,
      Math.min(
        20 - existingInvitations,
        65 - camp.roster.length
      )
    );

    if (availableSlots === 0) continue;

    const candidates = current.players
      .filter(player =>
        player.organizationId === team.id &&
        team.playerIds.includes(player.id) &&
        player.rosterStatus === "minor-league" &&
        !player.onFortyMan &&
        !player.onActiveRoster &&
        !invited.has(player.id) &&
        !pendingDFA.has(player.id)
      )
      .map(player => {
        const war = projections.get(player.id)?.projectedWar;
        const prospect = player.prospectProjectionScore;

        const performanceScore =
          typeof war === "number" && Number.isFinite(war)
            ? Math.max(0, war) * 10
            : 0;

        const prospectScore =
          typeof prospect === "number" &&
          Number.isFinite(prospect)
            ? Math.max(0, prospect) * 0.5
            : 0;

        return {
          player,
          pitcher: isPitcher(player.position),
          score: performanceScore + prospectScore,
        };
      })
      .filter(candidate => candidate.score > 0)
      .sort((a, b) =>
        b.score - a.score ||
        a.player.id - b.player.id
      );

    const selected = [];
    const selectedIds = new Set<number>();

    const pitchers = candidates
      .filter(candidate => candidate.pitcher)
      .slice(0, Math.ceil(availableSlots / 2));

    const hitters = candidates
      .filter(candidate => !candidate.pitcher)
      .slice(0, Math.floor(availableSlots / 2));

    for (const candidate of [...pitchers, ...hitters]) {
      selected.push(candidate);
      selectedIds.add(candidate.player.id);
    }

    for (const candidate of candidates) {
      if (selected.length >= availableSlots) break;
      if (selectedIds.has(candidate.player.id)) continue;

      selected.push(candidate);
      selectedIds.add(candidate.player.id);
    }

    for (const candidate of selected) {
      current = inviteSpringTrainingPlayer(
        current,
        team.id,
        candidate.player.id
      );

      summary.invitationsCreated++;

      if (candidate.pitcher) {
        summary.pitchersInvited++;
      } else {
        summary.positionPlayersInvited++;
      }
    }
  }

  return {
    universe: current,
    summary,
  };
}
