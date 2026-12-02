import { getMLBSeasonCalendar } from "../mlbSeasonCalendar";
import { getCalendarReferenceSeason } from "./getCalendarReferenceSeason";
import { getWaiverReportingPeriod } from "./getWaiverReportingPeriod";

export async function loadWaiverReportingCalendar(
  currentDate: string
): Promise<readonly string[]> {
  const year = getCalendarReferenceSeason(currentDate);

  const [previousSeason, currentSeason] = await Promise.all([
    getMLBSeasonCalendar(year - 1),
    getMLBSeasonCalendar(year),
  ]);

  const dates = [
    previousSeason.firstDate,
    currentSeason.firstDate,
  ];

  // Verify that the calendar covers the applicable reporting period.
  getWaiverReportingPeriod(currentDate, dates);

  return dates;
}
