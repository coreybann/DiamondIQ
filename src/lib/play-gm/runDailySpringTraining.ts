import type { GMUniverse } from "./universeTypes";
import { initializeSpringTraining } from "./initializeSpringTraining";
import { activateSpringTraining } from "./activateSpringTraining";
import { synchronizeSpringTrainingRosters } from "./synchronizeSpringTrainingRosters";
import { runAISpringTrainingInvitations } from "./runAISpringTrainingInvitations";
import { runAIOpeningDayPreparation } from "./runAIOpeningDayPreparation";

export function runDailySpringTraining(
  universe: GMUniverse,
  humanTeamId: number,
  startDate: string,
  openingDay: string,
  projections: ReadonlyMap<number, {
    projectedWar: number;
  }>
) {
  let current = universe;

  const summary = {
    initialized: false,
    activated: false,
    invitationsCreated: 0,
    teamsFinalized: 0,
    teamsRequiringReview: 0,
    completed: false,
  };

  const reviews: {
    teamId: number;
    reason: string;
  }[] = [];

  if (
    current.springTraining?.season !== current.season &&
    current.currentDate < openingDay
  ) {
    current = initializeSpringTraining(
      current,
      startDate,
      openingDay
    );

    summary.initialized = true;
  }

  const spring = current.springTraining;

  if (
    !spring ||
    spring.season !== current.season ||
    spring.status === "completed"
  ) {
    return { universe: current, summary, reviews };
  }

  if (current.currentDate >= spring.endDate) {
    for (const camp of spring.camps) {
      if (!camp.openingDayRosterFinalized) {
        reviews.push({
          teamId: camp.teamId,
          reason: "Opening Day roster requires finalization.",
        });
      }
    }

    summary.teamsRequiringReview = reviews.length;

    if (reviews.length === 0) {
      current = {
        ...current,
        springTraining: {
          ...spring,
          status: "completed",
        },
      };

      summary.completed = true;
    }

    return { universe: current, summary, reviews };
  }

  const previousStatus = spring.status;

  current = activateSpringTraining(current);

  summary.activated =
    previousStatus === "scheduled" &&
    current.springTraining?.status === "active";

  current = synchronizeSpringTrainingRosters(current);

  const remainingDays = Math.round(
    (
      Date.parse(spring.endDate) -
      Date.parse(current.currentDate)
    ) / 86400000
  );

  if (remainingDays > 7) {
    const invitations = runAISpringTrainingInvitations(
      current,
      humanTeamId,
      projections
    );

    current = invitations.universe;

    summary.invitationsCreated =
      invitations.summary.invitationsCreated;
  }

  if (
    current.springTraining?.status === "active" &&
    remainingDays <= 7
  ) {
    const preparation = runAIOpeningDayPreparation(
      current,
      humanTeamId,
      projections
    );

    current = preparation.universe;

    summary.teamsFinalized =
      preparation.summary.teamsFinalized;

    summary.teamsRequiringReview =
      preparation.summary.teamsRequiringReview;

    reviews.push(...preparation.reviews);
  }

  return {
    universe: current,
    summary,
    reviews,
  };
}
