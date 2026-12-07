import { runDynamicAILeagueSigningRound } from "./runDynamicAILeagueSigningRound";
import { buildAILeagueNegotiationPreferences } from "./buildAILeagueNegotiationPreferences";
import { evaluateLeaguePlayerDecisions } from "./evaluateLeaguePlayerDecisions";
import { evaluateTeamPositionStrength } from "./evaluateTeamPositionStrength";
import { evaluateLeaguePlayerMarkets } from "./evaluateLeaguePlayerMarkets";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import { loadAILeagueMarketData } from "./loadAIFreeAgentRankings";
import { buildAILeagueOfferTargets } from "./buildAILeagueOfferTargets";
import { runAILeagueOfferRound } from "./runAILeagueOfferRound";
import { runAILeagueNegotiationRound } from "./runAILeagueNegotiationRound";

type Franchise = Parameters<
  typeof loadAILeagueMarketData
>[0];

export async function previewAILeagueNegotiations(
  franchise: Franchise,
  negotiationRounds = 14,
  maxOffersPerTeam = 3
) {
  if (!franchise.universe) {
    throw new Error("Franchise universe is unavailable.");
  }

  if (franchise.phase !== "offseason") {
    throw new Error("Negotiation preview requires the offseason.");
  }

  if (
    !Number.isInteger(negotiationRounds) ||
    negotiationRounds < 0 ||
    negotiationRounds > 90
  ) {
    throw new Error("Invalid negotiation round count.");
  }

  const marketData = await loadAILeagueMarketData(franchise);
  const targets = buildAILeagueOfferTargets(
    marketData.rankings
  );

  const valuationsByPlayer = new Map<
    number,
    FreeAgentValuation
  >();

  for (const team of marketData.allTeamRankings) {
    for (const target of team.targets) {
      if (!valuationsByPlayer.has(target.playerId)) {
        valuationsByPlayer.set(
          target.playerId,
          target.valuation
        );
      }
    }
  }

  const initial = runAILeagueOfferRound(
    marketData.universe,
    franchise.teamId,
    targets,
    maxOffersPerTeam
  );

  let universe = initial.universe;
  const previewStartDate = universe.currentDate;

  let strengths = universe.teams.map(
    (team) =>
      evaluateTeamPositionStrength(
        team,
        universe,
        marketData.projections
      )
  );

  const initialPlayerMarkets = evaluateLeaguePlayerMarkets(
    universe,
    strengths,
    [...valuationsByPlayer.values()]
  );

  let preferencesByPlayer =
    buildAILeagueNegotiationPreferences(
      initialPlayerMarkets
    );

  console.log("NEGOTIATION PREFERENCE CONTEXT", {
    playersWithOffers:
      initialPlayerMarkets.playersWithOffers,
    playersWithPreferences:
      preferencesByPlayer.size,
    playersWithoutPreferences:
      initialPlayerMarkets.skippedPlayerCount,
    teamsEvaluated: strengths.length,
  });

  const effectiveProjections = new Map(
    marketData.projections
  );

  for (const valuation of valuationsByPlayer.values()) {
    if (
      !Number.isFinite(
        effectiveProjections.get(
          valuation.playerId
        )?.projectedWar
      ) &&
      valuation.projectedWar !== null &&
      Number.isFinite(valuation.projectedWar)
    ) {
      effectiveProjections.set(
        valuation.playerId,
        {
          playerId: valuation.playerId,
          projectedWar: valuation.projectedWar,
          season: 2027,
        }
      );
    }
  }

  const completedSignings: Array<{
    date: string;
    playerId: number;
    playerName: string;
    teamId: number;
    team: string;
    years: number;
    annualSalaryMillions: number;
    totalValueMillions: number;
  }> = [];

  const rounds: Array<{
    round: number;
    date: string;
    daysAdvanced: number;
    attemptedCount: number;
    revisedCount: number;
    unchangedCount: number;
    skippedCount: number;
    teamsRevisingOffers: number;
    signingEvaluations: number;
    signedCount: number;
    teamsCompletingSignings: number;
  }> = [];

  for (let i = 0; i < negotiationRounds; i++) {
    const date = new Date(
      `${previewStartDate}T00:00:00.000Z`
    );

    date.setUTCDate(date.getUTCDate() + i + 1);

    universe = {
      ...universe,
      currentDate: date.toISOString().slice(0, 10),
    };

    const result = runAILeagueNegotiationRound(
      universe,
      franchise.teamId,
      targets,
      preferencesByPlayer
    );

    universe = result.universe;

    const signingRound =
      runDynamicAILeagueSigningRound(
        universe,
        franchise.teamId,
        [...valuationsByPlayer.values()],
        effectiveProjections
      );

    const blockedSignings = signingRound.results.filter(
      entry =>
        entry.decision.decision === "accept" &&
        !entry.signed
    );

    if (blockedSignings.length > 0) {
      console.log(
        "BLOCKED AI SIGNINGS",
        universe.currentDate
      );

      console.table(
        blockedSignings.map(entry => ({
          player: entry.playerName,
          team: universe.teams.find(
            team =>
              team.id === entry.preferredOffer?.teamId
          )?.abbreviation,
          preferenceScore:
            entry.decision.preferredOfferScore,
          ownership:
            entry.eligibility?.approval?.decision,
          fortyManCount:
            entry.eligibility?.fortyManCount,
          availableRosterSpots:
            entry.eligibility?.availableRosterSpots,
          reason: entry.reason,
        }))
      );
    }

    universe = signingRound.universe;

    for (const signing of signingRound.signed) {
      const offer = signing.preferredOffer!;

      if (signing.designatedPlayerId !== null) {
        const outgoing = universe.players.find(
          player => player.id === signing.designatedPlayerId
        );

        const candidate =
          signing.rosterSpace?.approvedCandidate;

        console.log("AI DFA AND SIGNING COMPLETED");

        console.table([{
          date: universe.currentDate,
          team: universe.teams.find(
            team => team.id === offer.teamId
          )?.abbreviation,
          incomingPlayer: signing.playerName,
          outgoingPlayer: outgoing?.name,
          outgoingPlayerId: outgoing?.id,
          outgoingPosition: outgoing?.position,
          outgoingStatus: outgoing?.rosterStatus,
          outgoingWAR: candidate?.projectedWar,
          projectedWARUpgrade:
            candidate?.projectedWarUpgrade,
          expendabilityScore:
            candidate?.expendabilityScore,
          retainedSalaryMillions:
            outgoing?.salaryMillions,
          fortyManBefore:
            signing.rosterSpace?.fortyManCount,
          fortyManAfter: universe.players.filter(
            player =>
              player.organizationId === offer.teamId &&
              player.onFortyMan
          ).length,
          positionalDepthProtected:
            candidate?.depth.canRemovePlayer,
        }]);
      }

      completedSignings.push({
        date: universe.currentDate,
        playerId: signing.playerId,
        playerName: signing.playerName,
        teamId: offer.teamId,
        team: universe.teams.find(
          team => team.id === offer.teamId
        )?.abbreviation ?? "N/A",
        years: offer.years,
        annualSalaryMillions:
          offer.annualSalaryMillions,
        totalValueMillions:
          offer.totalValueMillions,
      });
    }

    if (signingRound.signedCount > 0) {
      strengths = universe.teams.map(
        team => evaluateTeamPositionStrength(
          team,
          universe,
          effectiveProjections
        )
      );

      preferencesByPlayer =
        buildAILeagueNegotiationPreferences(
          evaluateLeaguePlayerMarkets(
            universe,
            strengths,
            [...valuationsByPlayer.values()]
          )
        );
    }

    rounds.push({
      round: i + 1,
      date: universe.currentDate,
      daysAdvanced: i + 1,
      attemptedCount: result.attemptedCount,
      revisedCount: result.revisedCount,
      unchangedCount: result.unchangedCount,
      skippedCount: result.skippedCount,
      teamsRevisingOffers: result.teamsRevisingOffers,
      signingEvaluations:
        signingRound.evaluatedCount,
      signedCount: signingRound.signedCount,
      teamsCompletingSignings:
        signingRound.teamsCompletingSignings,
    });
  }

  strengths = universe.teams.map(
    team => evaluateTeamPositionStrength(
      team,
      universe,
      effectiveProjections
    )
  );

  console.log("AI SIGNING SUMMARY", {
    simulatedDays: rounds.length,
    completedSignings: completedSignings.length,
    teamsCompletingSignings: new Set(
      completedSignings.map(signing => signing.teamId)
    ).size,
    totalContractValueMillions: Number(
      completedSignings.reduce(
        (sum, signing) =>
          sum + signing.totalValueMillions,
        0
      ).toFixed(3)
    ),
  });

  console.table(completedSignings);

  const playerMarkets = evaluateLeaguePlayerMarkets(
    universe,
    strengths,
    [...valuationsByPlayer.values()]
  );

  console.log("PLAYER MARKET SUMMARY", {
    pendingOffers: playerMarkets.pendingOfferCount,
    playersWithOffers: playerMarkets.playersWithOffers,
    evaluatedPlayers: playerMarkets.evaluatedPlayerCount,
    skippedPlayers: playerMarkets.skippedPlayerCount,
  });

  console.table(
    playerMarkets.markets.map((market) => {
      const preferred = market.preferredOffer;

      return {
        player: market.playerName,
        position: market.position,
        offers: market.pendingOfferCount,
        preferredTeam: universe.teams.find(
          (team) => team.id === preferred?.teamId
        )?.abbreviation ?? "N/A",
        years: preferred?.years ?? null,
        aav: preferred?.annualSalaryMillions ?? null,
        totalValue: preferred?.totalValueMillions ?? null,
        preferenceScore: preferred?.overallScore ?? null,
        playingTime: preferred?.playingTimeScore ?? null,
        competitiveness: preferred?.competitivenessScore ?? null,
        familiarity: preferred?.familiarityScore ?? null,
      };
    })
  );

  if (playerMarkets.skipped.length > 0) {
    console.table(playerMarkets.skipped);
  }

  const playerDecisions = evaluateLeaguePlayerDecisions(
    universe,
    playerMarkets
  );

  console.log("PLAYER DECISION SUMMARY", {
    currentDate: playerDecisions.currentDate,
    evaluated: playerDecisions.evaluatedPlayerCount,
    accepted: playerDecisions.acceptanceCount,
    negotiating: playerDecisions.negotiationCount,
    rejected: playerDecisions.rejectionCount,
    waiting: playerDecisions.waitingCount,
    skipped: playerDecisions.skippedPlayerCount,
  });

  console.table(
    playerDecisions.decisions.map((entry) => ({
      player: entry.playerName,
      position: entry.position,
      decision: entry.decision,
      stage: entry.timing.stage,
      elapsedDays: entry.timing.elapsedDays,
      preferredTeam: universe.teams.find(
        (team) => team.id === entry.preferredTeamId
      )?.abbreviation ?? "N/A",
      preferenceScore: entry.preferredOfferScore,
      acceptanceThreshold:
        entry.thresholds.acceptanceScore,
      scoreGap: entry.acceptanceScoreGap,
      daysUntilDecision:
        entry.timing.daysUntilDecisionWindow,
      reason: entry.reason,
    }))
  );

  const decisionTimeline = [
    0, 7, 14, 21, 30, 45, 60, 90
  ].map((days) => {
    const date = new Date(
      `${universe.currentDate}T00:00:00.000Z`
    );

    date.setUTCDate(date.getUTCDate() + days);

    const simulatedUniverse = {
      ...universe,
      currentDate: date.toISOString().slice(0, 10),
    };

    const evaluation = evaluateLeaguePlayerDecisions(
      simulatedUniverse,
      playerMarkets
    );

    return {
      daysAdvanced: days,
      date: evaluation.currentDate,
      evaluated: evaluation.evaluatedPlayerCount,
      accepted: evaluation.acceptanceCount,
      negotiating: evaluation.negotiationCount,
      rejected: evaluation.rejectionCount,
      waiting: evaluation.waitingCount,
      skipped: evaluation.skippedPlayerCount,
    };
  });

  console.log("PLAYER DECISION TIMELINE");
  console.table(decisionTimeline);

  return {
    previewStartDate,
    previewEndDate: universe.currentDate,
    simulatedDays: rounds.length,
    decisionTimeline,
    playerDecisions,
    playerMarkets,
    previewOnly: true,
    completedSignings,
    totalSignings: completedSignings.length,
    universe,
    valuations: [...valuationsByPlayer.values()],
    projections: marketData.projections,
    initial,
    rounds,
    totalRevisions: rounds.reduce(
      (sum, round) => sum + round.revisedCount,
      0
    ),
  };
}
