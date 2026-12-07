import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import { negotiateAIContractOffer } from "./negotiateAIContractOffer";
import type { RankedAIContractInput } from "./submitRankedAIContractOffer";
import type { GMUniverse } from "./universeTypes";

export type AILeaguePlayerPreferenceContext = NonNullable<
  Parameters<typeof negotiateAIContractOffer>[3]["playerPreference"]
>;

export function runAILeagueNegotiationRound(
  universe: GMUniverse,
  humanTeamId: number,
  targetsByTeam: ReadonlyMap<
    number,
    readonly RankedAIContractInput[]
  >,
  preferencesByPlayer?: ReadonlyMap<
    number,
    AILeaguePlayerPreferenceContext
  >
) {
  if (!universe.teams.some(team => team.id === humanTeamId)) {
    throw new Error("Human-controlled team not found.");
  }

  let updatedUniverse = universe;

  const pendingOffers = (universe.contractOffers ?? [])
    .filter(
      offer =>
        offer.status === "pending" &&
        isManagementActionAuthorized(universe, humanTeamId, offer.teamId, "freeAgentSignings", "ai")
    )
    .sort(
      (a, b) =>
        a.teamId - b.teamId ||
        a.playerId - b.playerId ||
        a.id.localeCompare(b.id)
    );

  const results: Array<
    ReturnType<typeof negotiateAIContractOffer>
  > = [];

  let skippedCount = 0;

  for (const offer of pendingOffers) {
    const target = targetsByTeam
      .get(offer.teamId)
      ?.find(entry => entry.playerId === offer.playerId);

    if (!target) {
      skippedCount++;
      continue;
    }

    const roundSnapshot = {
      ...updatedUniverse,
      contractOffers: (updatedUniverse.contractOffers ?? [])
        .map(current => {
          if (current.teamId === offer.teamId) {
            return current;
          }

          return (universe.contractOffers ?? []).find(
            original => original.id === current.id
          ) ?? current;
        }),
    };

    const result = negotiateAIContractOffer(
      roundSnapshot,
      humanTeamId,
      offer.id,
      {
        marketAnnualSalaryMillions:
          target.marketAnnualSalaryMillions,
        fitScore: target.fitScore,
        projectedWar: target.projectedWar,
        needScore: target.needScore,
        playerPreference:
          preferencesByPlayer?.get(offer.playerId),
      }
    );

    results.push(result);

    if (result.revised) {
      updatedUniverse = {
        ...updatedUniverse,
        contractOffers: (updatedUniverse.contractOffers ?? [])
          .map(current =>
            current.id === result.offer.id
              ? result.offer
              : current
          ),
      };
    }
  }

  const revisedResults = results.filter(
    result => result.revised
  );

  return {
    universe: updatedUniverse,
    humanTeamId,
    teamsProcessed: universe.teams.filter(team => isManagementActionAuthorized(universe, humanTeamId, team.id, "freeAgentSignings", "ai")).length,
    pendingOfferCount: pendingOffers.length,
    attemptedCount: results.length,
    revisedCount: revisedResults.length,
    unchangedCount: results.length - revisedResults.length,
    skippedCount,
    teamsRevisingOffers: new Set(
      revisedResults.map(result => result.offer.teamId)
    ).size,
    results,
  };
}
