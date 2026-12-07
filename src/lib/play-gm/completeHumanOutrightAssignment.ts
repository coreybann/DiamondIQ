import type { FranchiseSave } from "./franchiseStorage";
import { loadFranchiseDayInputs } from "./loadFranchiseDayInputs";
import { updateFranchiseUniverse } from "./updateFranchiseUniverse";
import { buildOutrightMarketValuations } from "./buildOutrightMarketValuations";
import { buildOutrightSalaryExposureIndex } from "./buildOutrightSalaryExposureIndex";
import { normalizeOutrightSalaryExposure } from "./normalizeOutrightSalaryExposure";
import { buildAIOutrightDecisionContextProvider } from "./buildAIOutrightDecisionContextProvider";
import { resolveAIOutrightPlayerDecision } from "./resolveAIOutrightPlayerDecision";
import { evaluateOutrightAssignmentRights } from "./evaluateOutrightAssignmentRights";
import { outrightPlayerAssignment } from "./outrightPlayerAssignment";

export async function completeHumanOutrightAssignment(
  franchise: FranchiseSave,
  recordId: string
) {
  const inputs = await loadFranchiseDayInputs(franchise);

  let outcome = "";

  const updated = await updateFranchiseUniverse(
    franchise.id,
    universe => {
      const record = (universe.dfaRecords ?? []).find(
        entry => entry.id === recordId
      );

      if (
        !record ||
        record.teamId !== franchise.teamId ||
        record.status !== "cleared-waivers"
      ) {
        throw new Error("Invalid human GM outright assignment.");
      }

      const player = universe.players.find(
        entry => entry.id === record.playerId
      );

      if (!player) {
        throw new Error("Player not found.");
      }

      const rights = evaluateOutrightAssignmentRights(player);

      if (rights.requiresReview) {
        throw new Error("Player assignment rights require review.");
      }

      if (rights.canAssignWithoutConsentOrElection) {
        const result = outrightPlayerAssignment(
          universe,
          franchise.teamId,
          recordId
        );

        outcome = "outrighted";

        return result;
      }

      const market = buildOutrightMarketValuations(
        universe,
        inputs.valuations,
        inputs.projections,
        inputs.historicalWarByPlayer
      );

      const financials = buildOutrightSalaryExposureIndex(
        universe,
        inputs.protections
      );

      const normalization = normalizeOutrightSalaryExposure(
        financials.salaryRiskByPlayer,
        market.valuations
      );

      const provider = buildAIOutrightDecisionContextProvider(
        market.valuations,
        inputs.projections,
        normalization.annualizedRiskByPlayer
      );

      const context = provider(universe, player.id, record.teamId);

      const result = resolveAIOutrightPlayerDecision(
        universe,
        recordId,
        context,
        inputs.protections.get(player.id),
        inputs.payrollInclusionByPlayer?.get(player.id) ?? null
      );

      outcome = result.status;

      return result.universe;
    },
    franchise.revision ?? 0
  );

  return {
    franchise: updated,
    outcome,
  };
}
