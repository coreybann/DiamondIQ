import type {
  DeferredElectionConfirmationIndex,
} from "./runLeagueDeferredElectionRound";
import type { GMUniverse } from "./universeTypes";
import {
  buildDeferredElectionMarketValuations,
} from "./buildDeferredElectionMarketValuations";
import {
  normalizeOutrightSalaryExposure,
} from "./normalizeOutrightSalaryExposure";
import {
  buildAIOutrightDecisionContextProvider,
} from "./buildAIOutrightDecisionContextProvider";
import {
  runLeagueDeferredElectionRound,
  type DeferredElectionCalendarProvider,
} from "./runLeagueDeferredElectionRound";

type Valuations = Parameters<
  typeof buildDeferredElectionMarketValuations
>[1];

type Projections = Parameters<
  typeof buildDeferredElectionMarketValuations
>[2];

export type GMDeferredElectionContractProtection = {
  remainingGuaranteedSalaryMillions: number | null;
  guaranteedSalaryProtectedOnElectionMillions: number | null;
};

export function runFinanciallyEvaluatedDeferredElectionRound(
  universe: GMUniverse,
  calendarProvider: DeferredElectionCalendarProvider,
  valuations: Valuations,
  projections: Projections,
  historicalWarByPlayer: ReadonlyMap<number, number>,
  protections: ReadonlyMap<
    number,
    GMDeferredElectionContractProtection
  >,
  payrollInclusionByPlayer:
    ReadonlyMap<number, number | null> = new Map(),
  confirmations: DeferredElectionConfirmationIndex = new Map()
) {
  const market = buildDeferredElectionMarketValuations(
    universe,
    valuations,
    projections,
    historicalWarByPlayer
  );

  const salaryRiskByPlayer =
    new Map<number, number | null>();

  for (const player of universe.players) {
    if (
      player.assignmentRights
        ?.deferredOutrightElection?.status !== "pending"
    ) {
      continue;
    }

    const protection = protections.get(player.id);

    const remaining =
      protection?.remainingGuaranteedSalaryMillions ?? null;

    const protectedSalary =
      protection
        ?.guaranteedSalaryProtectedOnElectionMillions ?? null;

    for (const amount of [remaining, protectedSalary]) {
      if (
        amount !== null &&
        (!Number.isFinite(amount) || amount < 0)
      ) {
        throw new Error(
          "Invalid deferred election contract protection."
        );
      }
    }

    if (
      remaining !== null &&
      protectedSalary !== null &&
      protectedSalary > remaining
    ) {
      throw new Error(
        "Deferred election protection exceeds guaranteed salary."
      );
    }

    const risk =
      remaining === 0
        ? 0
        : remaining === null || protectedSalary === null
          ? null
          : Number(
              (remaining - protectedSalary).toFixed(6)
            );

    salaryRiskByPlayer.set(player.id, risk);
  }

  const normalization = normalizeOutrightSalaryExposure(
    salaryRiskByPlayer,
    market.valuations
  );

  const contextProvider =
    buildAIOutrightDecisionContextProvider(
      market.valuations,
      projections,
      normalization.annualizedRiskByPlayer
    );

  const round = runLeagueDeferredElectionRound(
    universe,
    calendarProvider,
    contextProvider,
    confirmations
  );

  const existingObligationIds = new Set(
    (universe.retainedSalaryObligations ?? []).map(
      obligation => obligation.id
    )
  );

  const electedPlayerIds = new Set(
    round.results
      .filter(result =>
        result.status === "elected-free-agency"
      )
      .map(result => result.playerId)
  );

  const evaluatedObligationIds: string[] = [];

  const obligations =
    (round.universe.retainedSalaryObligations ?? []).map(
      obligation => {
        if (
          existingObligationIds.has(obligation.id) ||
          obligation.source !== "outright-election" ||
          !electedPlayerIds.has(obligation.playerId)
        ) {
          return obligation;
        }

        const protection = protections.get(
          obligation.playerId
        );

        const remaining =
          protection?.remainingGuaranteedSalaryMillions ?? null;

        const forfeited =
          salaryRiskByPlayer.get(obligation.playerId) ?? null;

        if (
          remaining === null ||
          forfeited === null
        ) {
          throw new Error(
            "Executed deferred election lacks financial evaluation."
          );
        }

        const retained = Number(
          (remaining - forfeited).toFixed(6)
        );

        if (
          !Number.isFinite(retained) ||
          retained < 0 ||
          forfeited < 0 ||
          Math.abs(retained + forfeited - remaining) > 0.000001
        ) {
          throw new Error(
            "Deferred election salary amounts do not reconcile."
          );
        }

        const payrollIncludedSalaryMillions =
          payrollInclusionByPlayer.get(
            obligation.playerId
          ) ?? null;

        const team = round.universe.teams.find(
          entry => entry.id === obligation.teamId
        );

        if (!team) {
          throw new Error(
            "Deferred election payroll organization missing."
          );
        }

        if (
          payrollIncludedSalaryMillions !== null &&
          (
            !Number.isFinite(payrollIncludedSalaryMillions) ||
            payrollIncludedSalaryMillions < 0 ||
            payrollIncludedSalaryMillions > team.payrollMillions
          )
        ) {
          throw new Error(
            "Invalid deferred election payroll inclusion."
          );
        }

        evaluatedObligationIds.push(obligation.id);

        return {
          ...obligation,
          payrollIncludedSalaryMillions,
          remainingGuaranteedSalaryMillions: remaining,
          totalRetainedSalaryMillions: retained,
          totalForfeitedSalaryMillions: forfeited,
          retainedSalaryMillions: retained === 0 ? 0 : null,
          status: retained === 0
            ? "resolved" as const
            : "requires-review" as const,
        };
      }
    );

  if (
    evaluatedObligationIds.length !==
      electedPlayerIds.size
  ) {
    throw new Error(
      "Deferred election salary obligation count mismatch."
    );
  }

  const affectedTeamIds = new Set(
    obligations
      .filter(obligation =>
        evaluatedObligationIds.includes(obligation.id)
      )
      .map(obligation => obligation.teamId)
  );

  for (const teamId of affectedTeamIds) {
    const team = round.universe.teams.find(
      entry => entry.id === teamId
    )!;

    const included = obligations
      .filter(obligation =>
        obligation.teamId === teamId &&
        obligation.season === universe.season
      )
      .reduce(
        (total, obligation) =>
          total +
          (obligation.payrollIncludedSalaryMillions ?? 0),
        0
      );

    if (included > team.payrollMillions + 0.000001) {
      throw new Error(
        "Combined deferred salary inclusion exceeds team payroll."
      );
    }
  }

  const updatedUniverse: GMUniverse =
    evaluatedObligationIds.length === 0
      ? round.universe
      : {
          ...round.universe,
          retainedSalaryObligations: obligations,
        };

  return {
    ...round,
    universe: updatedUniverse,
    evaluatedObligationIds,
    marketValuations: market.valuations,
    generatedMarketValuationPlayerIds:
      market.generatedPlayerIds,
    missingMarketValuationPlayerIds:
      market.missingPlayerIds,
    salaryRiskByPlayer,
    normalization,
  };
}
