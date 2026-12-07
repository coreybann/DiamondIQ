import type { GMUniverse } from "./universeTypes";

import {
  initializeLeagueNews,
} from "./manageLeagueNews";

import {
  generateTransactionNews,
} from "./generateTransactionNews";

import {
  generatePlayerEventNews,
  type GMPlayerHealthNewsEvent,
} from "./generatePlayerEventNews";

import {
  generateLeagueEventNews,
  type GMCompetitiveNewsEvent,
} from "./generateLeagueEventNews";

import {
  generateTradeRumors,
  type GMTradeRumorInterest,
} from "./generateTradeRumors";

import {
  generateFreeAgencyRumors,
  type GMFreeAgencyRumorInterest,
} from "./generateFreeAgencyRumors";

import {
  resolveLeagueRumors,
} from "./resolveLeagueRumors";

export function collectHealthNewsEvents(
  universe: GMUniverse
): GMPlayerHealthNewsEvent[] {
  const events: GMPlayerHealthNewsEvent[] = [];

  for (
    const injury of
    universe.playerHealth?.injuries ?? []
  ) {
    const days = Math.round(
      (
        Date.parse(injury.estimatedRecoveryDate) -
        Date.parse(injury.injuryDate)
      ) / 86400000
    );

    events.push({
      id: injury.id + ":injury",
      season: universe.season,
      date: injury.injuryDate,
      playerId: injury.playerId,
      teamId: injury.teamIdAtInjury,
      type: "injury",
      injuryName: injury.injuryName,
      expectedRecoveryDays:
        Number.isFinite(days) && days >= 0
          ? days
          : null,
    });

    if (injury.actualRecoveryDate) {
      events.push({
        id: injury.id + ":recovery",
        season: universe.season,
        date: injury.actualRecoveryDate,
        playerId: injury.playerId,
        teamId: injury.teamIdAtInjury,
        type: "recovery",
        injuryName: injury.injuryName,
        expectedRecoveryDays: null,
      });
    }
  }

  return events;
}

export function collectCompetitiveNewsEvents(
  universe: GMUniverse
): GMCompetitiveNewsEvent[] {
  const events: GMCompetitiveNewsEvent[] = [];

  const teams = new Map(
    universe.teams.map(
      team => [team.id, team.name]
    )
  );

  const teamName = (id: number) =>
    teams.get(id) ?? "Team " + id;

  const draft = universe.amateurDraft;

  if (draft) {
    const prospects = new Map(
      draft.prospects.map(
        prospect => [prospect.id, prospect]
      )
    );

    for (const pick of draft.picks) {
      if (
        pick.status !== "selected" ||
        !pick.selectionDate ||
        !pick.prospectId
      ) continue;

      const prospect = prospects.get(
        pick.prospectId
      );

      if (!prospect) continue;

      events.push({
        id: pick.id,
        season: pick.season,
        date: pick.selectionDate,
        category: "draft",
        headline:
          teamName(pick.selectingTeamId) +
          " draft " + prospect.name,
        summary:
          prospect.name + ", " +
          prospect.position +
          ", was selected with overall pick " +
          pick.overallPick +
          " in round " + pick.round + ".",
        teamIds: [pick.selectingTeamId],
        playerIds:
          prospect.signedPlayerId === null
            ? []
            : [prospect.signedPlayerId],
      });
    }
  }

  const postseason = universe.postseason;

  if (postseason) {
    for (const series of postseason.series) {
      if (
        series.status !== "completed" ||
        series.winnerTeamId === null ||
        series.loserTeamId === null ||
        !series.completedDate
      ) continue;

      const winner = series.winnerTeamId;
      const loser = series.loserTeamId;

      const championship =
        postseason.worldSeriesChampionTeamId === winner &&
        postseason.worldSeriesRunnerUpTeamId === loser &&
        postseason.completedDate === series.completedDate;

      const round = String(series.round)
        .replace(/-/g, " ");

      const winnerWins =
        winner === series.higherSeedTeamId
          ? series.higherSeedWins
          : series.lowerSeedWins;

      const loserWins =
        winner === series.higherSeedTeamId
          ? series.lowerSeedWins
          : series.higherSeedWins;

      events.push({
        id: series.id,
        season: series.season,
        date: series.completedDate,
        category: championship
          ? "championship"
          : "postseason",
        headline:
          teamName(winner) +
          (
            championship
              ? " win World Series"
              : " win " + round + " series"
          ),
        summary:
          teamName(winner) +
          " defeated " + teamName(loser) +
          " " + winnerWins + "-" +
          loserWins + " in the series.",
        teamIds: [winner, loser],
        playerIds: [],
      });
    }
  }

  return events;
}

export function collectTradeRumorInterest(
  universe: GMUniverse
): GMTradeRumorInterest[] {
  const interests: GMTradeRumorInterest[] = [];

  for (
    const negotiation of
    universe.tradeNegotiations ?? []
  ) {
    if (
      negotiation.status !== "counteroffer" &&
      negotiation.status !== "accepted"
    ) continue;

    if (
      negotiation.updatedDate > universe.currentDate ||
      Date.parse(universe.currentDate) -
        Date.parse(negotiation.updatedDate) >
        7 * 86400000
    ) continue;

    const proposal = negotiation.currentProposal;

    const score =
      negotiation.status === "accepted"
        ? 95
        : 75;

    for (const playerId of proposal.teamAPlayerIds) {
      interests.push({
        playerId,
        interestedTeamId: proposal.teamBId,
        interestScore: score,
        relatedEventId: negotiation.id,
      });
    }

    for (const playerId of proposal.teamBPlayerIds) {
      interests.push({
        playerId,
        interestedTeamId: proposal.teamAId,
        interestScore: score,
        relatedEventId: negotiation.id,
      });
    }
  }

  return interests;
}

export function collectFreeAgencyRumorInterest(
  universe: GMUniverse
): GMFreeAgencyRumorInterest[] {
  const interests: GMFreeAgencyRumorInterest[] = [];

  for (
    const offer of
    universe.contractOffers ?? []
  ) {
    if (offer.status !== "pending") continue;

    const updated =
      offer.lastRevisedDate ?? offer.createdDate;

    if (
      updated > universe.currentDate ||
      Date.parse(universe.currentDate) -
        Date.parse(updated) >
        7 * 86400000
    ) continue;

    interests.push({
      playerId: offer.playerId,
      interestedTeamId: offer.teamId,
      interestScore: 80,
      relatedEventId: offer.id,
    });
  }

  return interests;
}

export function integrateFranchiseNews(
  universe: GMUniverse
): GMUniverse {
  let updated = initializeLeagueNews(universe);

  updated = generateTransactionNews(updated);

  updated = generatePlayerEventNews(
    updated,
    collectHealthNewsEvents(updated)
  );

  updated = generateLeagueEventNews(
    updated,
    collectCompetitiveNewsEvents(updated)
  );

  updated = resolveLeagueRumors(updated);

  updated = generateTradeRumors(
    updated,
    collectTradeRumorInterest(updated)
  );

  updated = generateFreeAgencyRumors(
    updated,
    collectFreeAgencyRumorInterest(updated)
  );

  if (
    updated.leagueNews!.lastProcessedDate ===
    updated.currentDate
  ) {
    return updated;
  }

  return {
    ...updated,
    leagueNews: {
      ...updated.leagueNews!,
      lastProcessedDate: updated.currentDate,
    },
  };
}
