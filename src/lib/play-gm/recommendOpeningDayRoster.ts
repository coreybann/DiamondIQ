import type { GMUniverse } from "./universeTypes";
import { evaluateSpringTrainingPlayers } from "./evaluateSpringTrainingPlayers";

export function recommendOpeningDayRoster(
  universe: GMUniverse,
  teamId: number,
  projections: ReadonlyMap<number, {
    projectedWar: number;
  }>
) {
  const evaluations = evaluateSpringTrainingPlayers(
    universe,
    teamId,
    projections
  );

  const players = new Map(
    universe.players.map(player => [player.id, player])
  );

  const eligible = evaluations.filter(evaluation => {
    const player = players.get(evaluation.playerId);

    return (
      player &&
      (
        player.onFortyMan ||
        (
          player.rosterStatus === "minor-league" &&
          player.minorLeagueContract?.status === "active" &&
          player.minorLeagueContract.teamId === teamId &&
          player.minorLeagueContract.startSeason <= universe.season &&
          player.minorLeagueContract.endSeason >= universe.season
        )
      ) &&
      player.rosterStatus !== "injured" &&
      evaluation.recommendation !== "requires-review"
    );
  });

  const isPitcher = (position: string) =>
    ["P", "SP", "RP", "CP"].includes(
      position.toUpperCase()
    );

  const pitchers = eligible.filter(
    player => isPitcher(player.position)
  );

  const hitters = eligible.filter(
    player => !isPitcher(player.position)
  );

  const selectedPitchers = pitchers.slice(0, 13);

  const selectedHitters: typeof hitters = [];
  const selectedIds = new Set<number>();

  const positionalTargets = [
    { positions: ["C"], count: 2 },
    { positions: ["1B"], count: 1 },
    { positions: ["2B"], count: 1 },
    { positions: ["3B"], count: 1 },
    { positions: ["SS"], count: 1 },
    { positions: ["LF", "CF", "RF", "OF"], count: 3 },
  ];

  const positionalShortages: string[] = [];

  for (const target of positionalTargets) {
    const candidates = hitters.filter(player =>
      target.positions.includes(
        player.position.toUpperCase()
      ) &&
      !selectedIds.has(player.playerId)
    );

    const selected = candidates.slice(0, target.count);

    for (const player of selected) {
      selectedHitters.push(player);
      selectedIds.add(player.playerId);
    }

    if (selected.length < target.count) {
      positionalShortages.push(
        target.positions.join("/") +
        ": " +
        (target.count - selected.length) +
        " needed"
      );
    }
  }

  for (const player of hitters) {
    if (selectedHitters.length >= 13) break;
    if (selectedIds.has(player.playerId)) continue;

    selectedHitters.push(player);
    selectedIds.add(player.playerId);
  }

  const recommended = [
    ...selectedPitchers,
    ...selectedHitters,
  ];

  const recommendedIds = new Set(
    recommended.map(player => player.playerId)
  );

  return {
    teamId,
    recommendedPlayerIds: [...recommendedIds],
    recommended,
    pitchers: selectedPitchers.length,
    positionPlayers: selectedHitters.length,
    rosterSize: recommended.length,
    openRosterSpots: 26 - recommended.length,
    positionalShortages,
    nonRosterCandidates: evaluations.filter(
      player =>
        !player.onFortyMan &&
        player.recommendation !== "requires-review"
    ),
    remainingCandidates: evaluations.filter(
      player => !recommendedIds.has(player.playerId)
    ),
    requiresReview:
      recommended.length !== 26 ||
      positionalShortages.length > 0,
  };
}
