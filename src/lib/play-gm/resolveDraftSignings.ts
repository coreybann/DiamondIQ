import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type {
  GMUniverse,
} from "./universeTypes";

import {
  calculateDraftSigningDemand,
  negotiateDraftSigning,
} from "./negotiateDraftSigning";

import {
  completeDraftSigning,
} from "./completeDraftSigning";

import {
  calculateDraftBonusPoolCharge,
} from "./initializeDraftBonusPools";

function roundMillions(value: number): number {
  return Math.round(value * 1000000) / 1000000;
}

export function runAIDraftSignings(
  universe: GMUniverse,
  humanTeamId: number,
  franchiseSeed: string
) {
  if (
    !universe.teams.some(
      team => team.id === humanTeamId
    )
  ) {
    throw new Error("Unknown human organization.");
  }

  if (!franchiseSeed.trim()) {
    throw new Error("Missing draft signing seed.");
  }

  const draft = universe.amateurDraft;

  if (
    !draft ||
    draft.season !== universe.season ||
    draft.status !== "signing-period" ||
    draft.draftEndDate === null ||
    draft.signingDeadline === null ||
    universe.currentDate <= draft.draftEndDate ||
    universe.currentDate > draft.signingDeadline
  ) {
    throw new Error("Active draft signing period required.");
  }

  let current = universe;

  let signed = 0;
  let unaffordable = 0;
  let deferred = 0;

  const signedPlayerIds: number[] = [];

  const records = draft.signings
    .filter(
      item =>
        isManagementActionAuthorized(
          universe,
          humanTeamId,
          item.teamId,
          "amateurDraft",
          "ai"
        ) &&
        (
          item.status === "pending" ||
          item.status === "negotiating"
        )
    )
    .sort((a, b) => {
      const aPick = draft.picks.find(
        item => item.id === a.pickId
      );

      const bPick = draft.picks.find(
        item => item.id === b.pickId
      );

      return (
        (aPick?.overallPick ?? Infinity) -
        (bPick?.overallPick ?? Infinity)
      );
    });

  for (const record of records) {
    const state = current.amateurDraft!;

    if (
      record.negotiationDecision !== "accepted"
    ) {
      if (
        record.lastNegotiationDate ===
        current.currentDate
      ) {
        deferred++;
        continue;
      }

      const demand = calculateDraftSigningDemand(
        current,
        record.teamId,
        record.prospectId,
        franchiseSeed
      );

      const pick = state.picks.find(
        item => item.id === record.pickId
      )!;

      const pool = state.bonusPools.find(
        item => item.teamId === record.teamId
      )!;

      const charge = calculateDraftBonusPoolCharge(
        pick.round,
        demand
      );

      const available = roundMillions(
        pool.allocatedMillions! -
        pool.committedMillions -
        pool.spentMillions
      );

      // Reserve slot allocations for other unsigned
      // first-ten-round selections.
      const reservedSlots = state.signings
        .filter(item =>
          item.teamId === record.teamId &&
          item.prospectId !== record.prospectId &&
          (
            item.status === "pending" ||
            item.status === "negotiating"
          ) &&
          item.negotiationDecision !== "accepted"
        )
        .reduce((total, item) => {
          const otherPick = state.picks.find(
            entry => entry.id === item.pickId
          );

          return total +
            (otherPick?.slotValueMillions ?? 0);
        }, 0);

      const spendable = roundMillions(
        Math.max(0, available - reservedSlots)
      );

      if (charge > spendable) {
        unaffordable++;
        continue;
      }

      current = negotiateDraftSigning(
        current,
        record.teamId,
        record.prospectId,
        demand,
        franchiseSeed
      ).universe;
    }

    const completed = completeDraftSigning(
      current,
      record.teamId,
      record.prospectId
    );

    current = completed.universe;
    signed++;
    signedPlayerIds.push(completed.player.id);
  }

  return {
    universe: current,
    signed,
    unaffordable,
    deferred,
    signedPlayerIds,
  };
}

export function resolveDraftSigningDeadline(
  universe: GMUniverse
) {
  const draft = universe.amateurDraft;

  if (
    !draft ||
    draft.season !== universe.season
  ) {
    throw new Error("Current amateur draft unavailable.");
  }

  if (draft.status === "completed") {
    return {
      universe,
      unsigned: 0,
      releasedCommitmentsMillions: 0,
      deductedSlotValuesMillions: 0,
    };
  }

  if (
    draft.status !== "signing-period" ||
    draft.signingDeadline === null ||
    universe.currentDate <= draft.signingDeadline
  ) {
    throw new Error("Draft signing deadline has not passed.");
  }

  if (
    draft.picks.some(
      item => item.status === "pending"
    )
  ) {
    throw new Error("Unresolved draft selections remain.");
  }

  const unresolved = draft.signings.filter(
    item =>
      item.status === "pending" ||
      item.status === "negotiating"
  );

  const unsignedIds = new Set<string>();

  const deductions = new Map<number, number>();
  const released = new Map<number, number>();

  for (const signing of unresolved) {
    if (unsignedIds.has(signing.prospectId)) {
      throw new Error("Duplicate unresolved signing.");
    }

    const pick = draft.picks.find(
      item => item.id === signing.pickId
    );

    const prospect = draft.prospects.find(
      item => item.id === signing.prospectId
    );

    if (
      !pick ||
      !prospect ||
      pick.status !== "selected" ||
      pick.prospectId !== signing.prospectId ||
      pick.selectingTeamId !== signing.teamId ||
      prospect.status !== "drafted" ||
      prospect.draftedByTeamId !== signing.teamId ||
      prospect.signedPlayerId !== null ||
      signing.playerId !== null
    ) {
      throw new Error("Inconsistent unsigned draft prospect.");
    }

    unsignedIds.add(signing.prospectId);

    const slot = pick.slotValueMillions ?? 0;

    deductions.set(
      signing.teamId,
      roundMillions(
        (deductions.get(signing.teamId) ?? 0) +
        slot
      )
    );

    if (
      signing.negotiationDecision === "accepted"
    ) {
      if (signing.signingBonusMillions === null) {
        throw new Error("Missing accepted signing bonus.");
      }

      const charge = calculateDraftBonusPoolCharge(
        pick.round,
        signing.signingBonusMillions
      );

      released.set(
        signing.teamId,
        roundMillions(
          (released.get(signing.teamId) ?? 0) +
          charge
        )
      );
    }
  }

  const bonusPools = draft.bonusPools.map(pool => {
    if (pool.allocatedMillions === null) {
      throw new Error("Unallocated draft bonus pool.");
    }

    const deduction =
      deductions.get(pool.teamId) ?? 0;

    const release =
      released.get(pool.teamId) ?? 0;

    const allocatedMillions = roundMillions(
      pool.allocatedMillions - deduction
    );

    const committedMillions = roundMillions(
      pool.committedMillions - release
    );

    if (
      allocatedMillions < 0 ||
      committedMillions !== 0
    ) {
      throw new Error(
        "Invalid final draft bonus pool accounting."
      );
    }

    return {
      ...pool,
      allocatedMillions,
      committedMillions,
    };
  });

  const updated: GMUniverse = {
    ...universe,
    amateurDraft: {
      ...draft,
      status: "completed",
      bonusPools,
      signings: draft.signings.map(item =>
        unsignedIds.has(item.prospectId)
          ? {
              ...item,
              status: "unsigned",
              signingBonusMillions: null,
              playerId: null,
              signedDate: null,
            }
          : item
      ),
      prospects: draft.prospects.map(item =>
        unsignedIds.has(item.id)
          ? {
              ...item,
              status: "unsigned",
              signedPlayerId: null,
            }
          : item
      ),
    },
  };

  return {
    universe: updated,
    unsigned: unsignedIds.size,
    releasedCommitmentsMillions: roundMillions(
      [...released.values()].reduce(
        (sum, value) => sum + value,
        0
      )
    ),
    deductedSlotValuesMillions: roundMillions(
      [...deductions.values()].reduce(
        (sum, value) => sum + value,
        0
      )
    ),
  };
}
