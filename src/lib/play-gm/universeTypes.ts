import type { GMMinorLeagueSeasonHistory } from "./minorLeagueSimulationTypes";

import type { GMMinorLeagueLevel } from "./minorLeagueSimulationTypes";
import type { GMMinorLeagueSimulationState } from "./minorLeagueSimulationTypes";
import type { GMLeagueNewsState } from "./leagueNewsTypes";

import type {
  GMAwardsSeasonState,
  GMAwardsHistory,
} from "./awardsTypes";

import type {
  GMPlayerCareerHistory,
} from "./playerCareerHistoryTypes";

import type {
  GMManagementResponsibilitySettings,
} from "./managementResponsibilityTypes";

import type {
  GMInternationalFreeAgencyState,
  GMInternationalFreeAgencyHistory,
} from "./internationalFreeAgencyTypes";

import type {
  GMRuleFiveDraftState,
  GMRuleFiveProfessionalService,
  GMRuleFiveRosterObligation,
  GMRuleFiveDraftHistory,
} from "./ruleFiveDraftTypes";

import type { GMContractExtensionOffer } from "./contractExtensionTypes";
import type { GMMinorLeagueContract } from "./minorLeagueContractTypes";
import type { GMTeamLineupConfiguration } from "./teamLineupTypes";

import type { GMRetirementHistory } from "./retirementTypes";
import type { GMSeasonHistory } from "./seasonArchiveTypes";
import type { GMPostseasonState } from "./postseasonTypes";
import type { GMAmateurDraftState } from "./amateurDraftTypes";
import type { GMPlayerDevelopmentState } from "./playerDevelopmentTypes";
import type { GMPlayerHealthState } from "./playerHealthTypes";
import type { GMGameSimulationState } from "./gameSimulationTypes";
import type { GMSpringTrainingState } from "./springTrainingTypes";
import type { GMContractTerms } from "./contractLifecycleTypes";
import type { GMArbitrationRecord } from "./arbitrationTypes";
import type { GMMinorLeagueOptionState } from "./minorLeagueOptionTypes";
import type { GMContractOption } from "./contractOptionTypes";
import type {
  GMRetainedSalaryObligation,
} from "./retainedSalaryTypes";

import type { GMPlayerAssignmentRights } from "./playerAssignmentRightsTypes";
import type { GMWaiverTeamStanding } from "./waiverPriorityTypes";
import type { GMWaiverClaim } from "./waiverTypes";
import type { GMDFARecord } from "./dfaTypes";
import type { GMContractOffer } from "./contractOfferTypes";
import type { GMFreeAgentCandidate } from "./freeAgentTypes";

export type GMPlayer = {
  minorLeagueLevel?: GMMinorLeagueLevel;
  minorLeagueContract?: GMMinorLeagueContract;
  contractTerms?: GMContractTerms;
  id: number;
  name: string;
  age: number | null;
  position: string;
  bats: string;
  throws: string;

  organizationId: number | null;

  rosterStatus:
    | "active"
    | "40-man"
    | "minor-league"
    | "designated-for-assignment"
    | "injured"
    | "free-agent";

  onFortyMan: boolean;
  onActiveRoster: boolean;

  salaryMillions: number | null;
  salaryType:
    | "listed"
    | "projected"
    | "simulated"
    | "unknown";

  contractStatus: string;
  contractOption?: GMContractOption;

  // Optional for compatibility with existing franchises.
  assignmentRights?: GMPlayerAssignmentRights;

  // Optional for compatibility with existing franchise saves.
  minorLeagueOptions?: GMMinorLeagueOptionState;

  prospectProjectionScore: number | null;
  prospectDevelopmentScore: number | null;
};

export type GMTeam = {
  id: number;
  name: string;
  abbreviation: string;

  playerIds: number[];

  payrollMillions: number;
  payrollKnown: boolean;
  payrollBudgetMillions?: number;
  ownershipBudget?: {
    season: number;
    modelVersion: number;
    source?: "historical" | "simulated";
    historicalBaselineMillions: number;
    targetPayrollMillions: number;
    flexiblePayrollMillions: number;
    exceptionalPayrollMillions: number;
  };
};

export type GMTransaction = {
  id: string;
  date: string;
  type:
    | "trade"
    | "signing"
    | "release"
    | "roster-move";

  teamIds: number[];
  playerIds: number[];

  description: string;
};

export type GMUniverse = {
  minorLeagueSimulation?: GMMinorLeagueSimulationState;
  minorLeagueSeasonHistory?: GMMinorLeagueSeasonHistory;
  leagueNews?: GMLeagueNewsState;
  awards?: GMAwardsSeasonState;
  awardsHistory?: GMAwardsHistory;
  playerCareerHistory?: GMPlayerCareerHistory;
  managementResponsibilitySettings?: GMManagementResponsibilitySettings;
  internationalFreeAgency?: GMInternationalFreeAgencyState;
  internationalFreeAgencyHistory?: GMInternationalFreeAgencyHistory;

  ruleFiveDraft?: GMRuleFiveDraftState;
  ruleFiveProfessionalService?: GMRuleFiveProfessionalService[];
  ruleFiveRosterObligations?: GMRuleFiveRosterObligation[];
  ruleFiveDraftHistory?: GMRuleFiveDraftHistory;

  contractExtensionOffers?: GMContractExtensionOffer[];
  teamLineupConfigurations?: GMTeamLineupConfiguration[];
  retirementHistory?: GMRetirementHistory;
  lastPlayerAgingSeason?: number;
  seasonHistory?: GMSeasonHistory;
  postseason?: GMPostseasonState;
  amateurDraft?: GMAmateurDraftState;
  playerDevelopment?: GMPlayerDevelopmentState;
  playerHealth?: GMPlayerHealthState;
  gameSimulation?: GMGameSimulationState;
  springTraining?: GMSpringTrainingState;
  arbitrationRecords?: GMArbitrationRecord[];
  lastFreeAgencyRoundDate?: string;
  tradeNegotiations?: import("./tradeTypes").GMTradeNegotiation[];

  retainedSalaryObligations?: GMRetainedSalaryObligation[];

  dfaRecords?: GMDFARecord[];
  releaseWaiverRecords?: import("./releaseWaiverTypes").GMReleaseWaiverRecord[];
  releaseWaiverClaims?: import("./releaseWaiverTypes").GMReleaseWaiverClaim[];
  releaseWaiverAcquisitionAccounting?: import("./releaseWaiverAccountingTypes").GMReleaseWaiverAcquisitionAccounting[];
  waiverClaims?: GMWaiverClaim[];
  teamStandings?: GMWaiverTeamStanding[];
  schemaVersion: 1;

  initializedAt: string;
  startingDate?: string;
  currentDate: string;
  season: number;

  teams: GMTeam[];
  players: GMPlayer[];
  transactions: GMTransaction[];

  // Optional for compatibility with existing franchise saves.
  freeAgentCandidates?: GMFreeAgentCandidate[];

  // Optional for compatibility with existing franchise saves.
  contractOffers?: GMContractOffer[];
};
