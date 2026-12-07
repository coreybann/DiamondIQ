import { calculateVoluntaryReportingDate } from "./calculateVoluntaryReportingDate";
import { selectWaiverReportingPeriod } from "./selectWaiverReportingPeriod";

export function getWaiverReportingPeriod(
  currentDate: string,
  championshipSeasonStartDates: readonly string[]
): string {
  const reportingDates =
    championshipSeasonStartDates.map(
      date => calculateVoluntaryReportingDate(date)
    );

  return selectWaiverReportingPeriod(
    currentDate,
    reportingDates
  );
}
