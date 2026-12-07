import type { GMUniverse } from "./universeTypes";
import type { ArbitrationContractControl } from "./evaluateArbitrationTenderEligibility";
import { evaluateArbitrationEligibility } from "./evaluateArbitrationEligibility";
import dataset from "../../../data/play-gm/player-contract-control-2027.json";

const records = new Map(
  dataset.records.map(record => [
    record.playerId,
    record,
  ])
);

export function loadArbitrationContractControls(
  universe: GMUniverse
): Map<number, ArbitrationContractControl> {
  const controls = new Map<
    number,
    ArbitrationContractControl
  >();

  for (const player of universe.players) {
    controls.set(player.id, "unknown");

    if (player.organizationId === null) {
      continue;
    }

    if (universe.season !== dataset.season) {
      continue;
    }

    const record = records.get(player.id);

    if (!record) {
      continue;
    }

    const signedDuringGameplay =
      universe.transactions.some(transaction =>
        transaction.type === "signing" &&
        transaction.playerIds.includes(player.id)
      );

    if (signedDuringGameplay) {
      continue;
    }

    if (record.contractControl === "guaranteed") {
      controls.set(player.id, "guaranteed");
      continue;
    }

    if (
      record.contractControl === "renewable" &&
      record.endYear === universe.season - 1 &&
      evaluateArbitrationEligibility(player)
        .arbitrationEligible
    ) {
      controls.set(player.id, "renewable");
    }
  }

  return controls;
}
