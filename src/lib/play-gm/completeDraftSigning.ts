import type {
  GMUniverse,
  GMPlayer,
  GMTransaction,
} from "./universeTypes";

import type {
  GMDraftSigningRecord,
  GMAmateurProspect,
} from "./amateurDraftTypes";

import {
  calculateDraftBonusPoolCharge,
} from "./initializeDraftBonusPools";

import {
  initializePlayerDevelopment,
} from "./initializePlayerDevelopment";

import {
  validateUniverseRosters,
} from "./validateUniverseRosters";

function roundMillions(value: number): number {
  return Math.round(value * 1000000) / 1000000;
}

export function allocateDraftPlayerId(
  universe: GMUniverse
): number {
  const occupied = new Set(
    universe.players.map(player => player.id)
  );

  for (const record of
    universe.playerDevelopment?.records ?? []
  ) {
    occupied.add(record.playerId);
  }

  for (const prospect of
    universe.amateurDraft?.prospects ?? []
  ) {
    if (prospect.signedPlayerId !== null) {
      occupied.add(prospect.signedPlayerId);
    }
  }

  for (const transaction of universe.transactions) {
    for (const playerId of transaction.playerIds) {
      occupied.add(playerId);
    }
  }

  let playerId = 1000000000;

  while (occupied.has(playerId)) {
    playerId++;
  }

  if (!Number.isSafeInteger(playerId)) {
    throw new Error("Professional player ID unavailable.");
  }

  return playerId;
}

export function completeDraftSigning(
  universe: GMUniverse,
  teamId: number,
  prospectId: string
) {
  const draft = universe.amateurDraft;

  if (
    !draft ||
    draft.season !== universe.season ||
    draft.status !== "signing-period"
  ) {
    throw new Error("Draft signing period unavailable.");
  }

  const date = universe.currentDate;

  const timestamp = Date.parse(
    date + "T00:00:00Z"
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== date ||
    draft.draftEndDate === null ||
    draft.signingDeadline === null ||
    date <= draft.draftEndDate ||
    date > draft.signingDeadline
  ) {
    throw new Error("Outside permitted signing period.");
  }

  const teams = universe.teams.filter(
    team => team.id === teamId
  );

  const signings = draft.signings.filter(
    item => item.prospectId === prospectId
  );

  const prospects = draft.prospects.filter(
    item => item.id === prospectId
  );

  if (
    teams.length !== 1 ||
    signings.length !== 1 ||
    prospects.length !== 1
  ) {
    throw new Error("Invalid draft signing references.");
  }

  const signing = signings[0];
  const prospect = prospects[0];

  if (
    signing.teamId !== teamId ||
    signing.status !== "negotiating" ||
    signing.negotiationDecision !== "accepted" ||
    signing.signingBonusMillions === null ||
    !Number.isFinite(signing.signingBonusMillions) ||
    signing.signingBonusMillions <= 0 ||
    signing.playerId !== null ||
    signing.signedDate !== null ||
    !signing.lastNegotiationDate ||
    signing.lastNegotiationDate > date ||
    prospect.status !== "drafted" ||
    prospect.draftedByTeamId !== teamId ||
    prospect.signedPlayerId !== null ||
    prospect.draftSeason !== universe.season
  ) {
    throw new Error("Accepted signing agreement required.");
  }

  const picks = draft.picks.filter(
    item => item.id === signing.pickId
  );

  if (
    picks.length !== 1 ||
    picks[0].status !== "selected" ||
    picks[0].prospectId !== prospectId ||
    picks[0].selectingTeamId !== teamId ||
    picks[0].season !== universe.season
  ) {
    throw new Error("Invalid draft pick signing rights.");
  }

  const pick = picks[0];

  const pools = draft.bonusPools.filter(
    item => item.teamId === teamId
  );

  if (
    pools.length !== 1 ||
    pools[0].allocatedMillions === null ||
    !Number.isFinite(pools[0].allocatedMillions) ||
    pools[0].allocatedMillions < 0 ||
    !Number.isFinite(pools[0].committedMillions) ||
    pools[0].committedMillions < 0 ||
    !Number.isFinite(pools[0].spentMillions) ||
    pools[0].spentMillions < 0
  ) {
    throw new Error("Invalid draft bonus pool.");
  }

  const pool = pools[0];

  const bonus = signing.signingBonusMillions;

  const poolCharge = calculateDraftBonusPoolCharge(
    pick.round,
    bonus
  );

  if (
    pool.committedMillions + 0.0000001 < poolCharge ||
    pool.committedMillions + pool.spentMillions >
      pool.allocatedMillions! + 0.0000001
  ) {
    throw new Error("Insufficient committed signing funds.");
  }

  for (const talent of [
    prospect.currentTalent,
    prospect.potentialTalent,
  ]) {
    if (
      talent === null ||
      !Number.isFinite(talent) ||
      talent < 20 ||
      talent > 80
    ) {
      throw new Error("Invalid amateur talent ratings.");
    }
  }

  if (
    prospect.currentTalent! >
    prospect.potentialTalent!
  ) {
    throw new Error("Invalid amateur talent projection.");
  }

  const playerId = allocateDraftPlayerId(universe);

  const player: GMPlayer = {
    id: playerId,
    name: prospect.name,
    age: prospect.age,
    position: prospect.position,
    bats: prospect.bats,
    throws: prospect.throws,
    organizationId: teamId,
    rosterStatus: "minor-league",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Minor League",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
  };

  const completedSigning: GMDraftSigningRecord = {
    ...signing,
    status: "signed",
    signedDate: date,
    playerId,
  };

  const signedProspect: GMAmateurProspect = {
    ...prospect,
    status: "signed",
    signedPlayerId: playerId,
  };

  const transaction: GMTransaction = {
    id: `draft-signing-${universe.season}-${prospectId}`,
    date,
    type: "signing",
    teamIds: [teamId],
    playerIds: [playerId],
    description:
      `${teams[0].name} signed drafted prospect ` +
      `${prospect.name} for $${bonus.toFixed(6)}M.`,
  };

  if (
    universe.transactions.some(
      item => item.id === transaction.id
    )
  ) {
    throw new Error("Duplicate draft signing transaction.");
  }

  const updated: GMUniverse = {
    ...universe,
    players: [
      ...universe.players,
      player,
    ],
    teams: universe.teams.map(team =>
      team.id === teamId
        ? {
            ...team,
            playerIds: [
              ...team.playerIds,
              playerId,
            ],
          }
        : team
    ),
    transactions: [
      ...universe.transactions,
      transaction,
    ],
    amateurDraft: {
      ...draft,
      prospects: draft.prospects.map(item =>
        item.id === prospectId
          ? signedProspect
          : item
      ),
      signings: draft.signings.map(item =>
        item.prospectId === prospectId
          ? completedSigning
          : item
      ),
      bonusPools: draft.bonusPools.map(item =>
        item.teamId === teamId
          ? {
              ...item,
              committedMillions: roundMillions(
                Math.max(
                  0,
                  item.committedMillions - poolCharge
                )
              ),
              spentMillions: roundMillions(
                item.spentMillions + poolCharge
              ),
            }
          : item
      ),
    },
  };

  const developed = initializePlayerDevelopment(
    updated
  );

  const finalUniverse: GMUniverse = {
    ...developed,
    playerDevelopment: {
      ...developed.playerDevelopment!,
      records:
        developed.playerDevelopment!.records.map(
          record =>
            record.playerId === playerId
              ? {
                  ...record,
                  baselineTalent:
                    prospect.currentTalent,
                  currentTalent:
                    prospect.currentTalent,
                  potentialTalent:
                    prospect.potentialTalent,
                  careerPeakTalent:
                    prospect.currentTalent,
                  ratingSource: "simulated",
                  lastProcessedDate: date,
                }
              : record
        ),
    },
  };

  validateUniverseRosters(
    finalUniverse.teams,
    finalUniverse.players
  );

  return {
    universe: finalUniverse,
    player,
    prospect: signedProspect,
    signing: completedSigning,
    transaction,
    signingBonusMillions: bonus,
    poolChargeMillions: poolCharge,
  };
}
