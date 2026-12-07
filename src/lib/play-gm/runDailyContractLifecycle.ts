import { resolveArbitrationHearing } from "./resolveArbitrationHearing";
import type { GMUniverse } from "./universeTypes";
import { applyArbitrationSettlement } from "./applyArbitrationSettlement";
import { executeContractDeparture } from "./executeContractDeparture";
import { evaluateContractExpiration } from "./evaluateContractExpiration";

export function runDailyContractLifecycle(
  universe: GMUniverse,
  confirmedPayrollPlayers: ReadonlySet<number> = new Set(),
  hearingWindow?: {
    startDate: string;
    endDate: string;
  }
) {
  let current = universe;

  const summary = {
    settlements: 0,
    hearingsResolved: 0,
    nonTenders: 0,
    expirations: 0,
    requiresReview: 0,
  };

  const reviews: {
    playerId: number;
    reason: string;
  }[] = [];

  function review(playerId: number, error: unknown) {
    summary.requiresReview++;

    reviews.push({
      playerId,
      reason: error instanceof Error
        ? error.message
        : "Contract processing requires review.",
    });
  }

  for (const originalRecord of universe.arbitrationRecords ?? []) {
    let record = originalRecord;
    if (record.season !== universe.season) {
      continue;
    }

    const confirmed = confirmedPayrollPlayers.has(
      record.playerId
    );

    try {
      if (
        record.status === "hearing-pending" &&
        hearingWindow &&
        hearingWindow.startDate <= hearingWindow.endDate &&
        current.currentDate >= hearingWindow.startDate &&
        current.currentDate <= hearingWindow.endDate
      ) {
        current = resolveArbitrationHearing(
          current,
          record.teamId,
          record.id
        );

        record = current.arbitrationRecords!.find(
          entry => entry.id === record.id
        )!;

        summary.hearingsResolved++;
      }

      if (
        record.status === "settled" ||
        record.status === "hearing-resolved"
      ) {
        const previous = current;

        current = applyArbitrationSettlement(
          current,
          record.teamId,
          record.id,
          confirmed
        );

        if (current !== previous) {
          summary.settlements++;
        }
      } else if (
        record.status === "non-tender-pending"
      ) {
        current = executeContractDeparture(
          current,
          record.teamId,
          record.playerId,
          "non-tender",
          confirmed
        );

        summary.nonTenders++;
      }
    } catch (error) {
      review(record.playerId, error);
    }
  }

  for (const player of current.players) {
    if (
      player.organizationId === null ||
      !player.contractTerms ||
      player.contractTerms.endSeason >= current.season
    ) {
      continue;
    }

    const eligibility = evaluateContractExpiration(
      current,
      player.organizationId,
      player.id
    );

    if (!eligibility.eligible) {
      review(player.id, eligibility.reason);
      continue;
    }

    try {
      current = executeContractDeparture(
        current,
        player.organizationId,
        player.id,
        "contract-expiration",
        confirmedPayrollPlayers.has(player.id)
      );

      summary.expirations++;
    } catch (error) {
      review(player.id, error);
    }
  }

  return {
    universe: current,
    summary,
    reviews,
  };
}
