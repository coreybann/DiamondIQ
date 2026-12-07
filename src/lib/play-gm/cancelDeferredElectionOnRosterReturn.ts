import type { GMUniverse } from "./universeTypes";

type Player = GMUniverse["players"][number];

export function cancelDeferredElectionOnRosterReturn(
  player: Player
): Player {
  const election =
    player.assignmentRights?.deferredOutrightElection;

  if (
    election?.status !== "pending" ||
    (!player.onFortyMan && !player.onActiveRoster)
  ) {
    return player;
  }

  return {
    ...player,
    assignmentRights: {
      ...player.assignmentRights!,
      deferredOutrightElection: {
        ...election,
        status: "cancelled",
      },
    },
  };
}

export function cancelLeagueDeferredElectionsOnRosterReturn(
  universe: GMUniverse
): GMUniverse {
  const players = universe.players.map(
    cancelDeferredElectionOnRosterReturn
  );

  if (
    players.every(
      (player, index) => player === universe.players[index]
    )
  ) {
    return universe;
  }

  return {
    ...universe,
    players,
  };
}
