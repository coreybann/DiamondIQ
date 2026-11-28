import { getMLBSeasonCalendar } from "../mlbSeasonCalendar";
import { getCalendarReferenceSeason } from "./getCalendarReferenceSeason";
import { getFranchiseCalendar } from "./getFranchiseCalendar";
import { loadPostseasonStatus } from "./loadPostseasonStatus";
import { loadSpringTrainingCalendar } from "./loadSpringTrainingCalendar";

export async function loadFranchiseCalendar(date: string) {
  const year = getCalendarReferenceSeason(date);

  const [springTraining, regularSeason] = await Promise.all([
    loadSpringTrainingCalendar(year),
    getMLBSeasonCalendar(year),
  ]);

  // Before Opening Day, the current year's postseason is irrelevant.
  if (date < regularSeason.firstDate) {
    return getFranchiseCalendar(
      date,
      springTraining.firstDate,
      regularSeason.firstDate,
      regularSeason.lastDate,
      { status: "unknown" }
    );
  }

  // During the regular season, postseason results are not needed.
  if (date <= regularSeason.lastDate) {
    return getFranchiseCalendar(
      date,
      springTraining.firstDate,
      regularSeason.firstDate,
      regularSeason.lastDate,
      { status: "unknown" }
    );
  }

  const postseason = await loadPostseasonStatus(year, date);

  return getFranchiseCalendar(
    date,
    springTraining.firstDate,
    regularSeason.firstDate,
    regularSeason.lastDate,
    postseason
  );
}
