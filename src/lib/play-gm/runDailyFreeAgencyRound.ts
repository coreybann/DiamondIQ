import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import { resolveHumanFreeAgentOffers } from "./resolveHumanFreeAgentOffers";
import type { GMUniverse } from "./universeTypes";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";

import { rankAIFreeAgentTargets } from "./rankAIFreeAgentTargets";
import { buildAILeagueOfferTargets } from "./buildAILeagueOfferTargets";
import { runAILeagueOfferRound } from "./runAILeagueOfferRound";
import { runAILeagueNegotiationRound } from "./runAILeagueNegotiationRound";
import { evaluateTeamPositionStrength } from "./evaluateTeamPositionStrength";
import { evaluateLeaguePlayerMarkets } from "./evaluateLeaguePlayerMarkets";
import { buildAILeagueNegotiationPreferences } from "./buildAILeagueNegotiationPreferences";
import { runDynamicAILeagueSigningRound } from "./runDynamicAILeagueSigningRound";

export function runDailyFreeAgencyRound(
  universe: GMUniverse,
  humanTeamId: number,
  valuations: readonly FreeAgentValuation[],
  projections: ReadonlyMap<number, PlayerWarProjection>,
  historicalWarByPlayer: ReadonlyMap<number, number>,
  maxOffersPerTeam = 3
) {
  if (!universe.teams.some(t => t.id === humanTeamId)) {
    throw new Error("Human-controlled organization not found.");
  }

  if (
    !Number.isInteger(maxOffersPerTeam) ||
    maxOffersPerTeam < 0
  ) {
    throw new Error("Invalid daily free agency offer limit.");
  }

  if (
    universe.lastFreeAgencyRoundDate &&
    universe.lastFreeAgencyRoundDate >= universe.currentDate
  ) {
    return {
      universe,
      offers: null,
      negotiations: null,
      signings: null,
      summary: {
        date: universe.currentDate,
        processed: false,
        offerGenerationScheduled: false,
        offersRevised: 0,
        playersEvaluated: 0,
        playersSigned: 0,
        teamsCompletingSignings: 0,
        transactionsCreated: 0,
      },
    };
  }

  const date = new Date(
    `${universe.currentDate}T00:00:00.000Z`
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== universe.currentDate
  ) {
    throw new Error("Invalid free agency processing date.");
  }

  const month = date.getUTCMonth() + 1;

  const offseasonMarket =
    month >= 11 || month <= 3;

  const offerGenerationScheduled =
    offseasonMarket || date.getUTCDay() === 1;

  const current = structuredClone(universe);
  const effectiveProjections = new Map(projections);
  const effectiveHistory = new Map(historicalWarByPlayer);

  for (const valuation of valuations) {
    if (
      valuation.projectedWar !== null &&
      Number.isFinite(valuation.projectedWar)
    ) {
      if (!Number.isFinite(
        effectiveProjections.get(valuation.playerId)?.projectedWar
      )) {
        effectiveProjections.set(valuation.playerId, {
          playerId: valuation.playerId,
          projectedWar: valuation.projectedWar,
          season: 2027,
        });
      }

      if (!Number.isFinite(
        effectiveHistory.get(valuation.playerId)
      )) {
        effectiveHistory.set(
          valuation.playerId,
          valuation.projectedWar * 2
        );
      }
    }
  }

  const rankings = current.teams
    .filter(team => isManagementActionAuthorized(current, humanTeamId, team.id, "freeAgentSignings", "ai"))
    .map(team => ({
      teamId: team.id,
      teamName: team.name,
      teamAbbreviation: team.abbreviation,
      targets: rankAIFreeAgentTargets(
        current,
        team.id,
        effectiveProjections,
        effectiveHistory
      ),
    }));

  const targets = buildAILeagueOfferTargets(rankings);

  const offers = runAILeagueOfferRound(
    current,
    humanTeamId,
    targets,
    offerGenerationScheduled ? maxOffersPerTeam : 0
  );

  const strengths = offers.universe.teams.map(team =>
    evaluateTeamPositionStrength(
      team,
      offers.universe,
      effectiveProjections
    )
  );

  const markets = evaluateLeaguePlayerMarkets(
    offers.universe,
    strengths,
    [...valuations]
  );

  const preferences =
    buildAILeagueNegotiationPreferences(markets);

  const negotiations = runAILeagueNegotiationRound(
    offers.universe,
    humanTeamId,
    targets,
    preferences
  );

  const signings = runDynamicAILeagueSigningRound(
    negotiations.universe,
    humanTeamId,
    [...valuations],
    effectiveProjections
  );

  const humanSignings = resolveHumanFreeAgentOffers(
    signings.universe,
    humanTeamId,
    valuations,
    effectiveProjections
  );

  return {
    universe: {
      ...humanSignings.universe,
      lastFreeAgencyRoundDate: universe.currentDate,
    },
    offers,
    negotiations,
    signings,
    summary: {
      date: universe.currentDate,
      processed: true,
      offerGenerationScheduled,
      offersRevised: negotiations.revisedCount,
      playersEvaluated: signings.evaluatedCount,
      playersSigned: signings.signedCount + humanSignings.signedCount,
      teamsCompletingSignings:
        signings.teamsCompletingSignings,
      transactionsCreated:
        humanSignings.universe.transactions.length -
        universe.transactions.length,
    },
  };
}
