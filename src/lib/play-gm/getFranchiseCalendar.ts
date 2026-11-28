export type FranchisePhase =
  | "offseason"
  | "spring-training"
  | "regular-season"
  | "postseason";

export type FranchiseCalendar = {
  season: number;
  phase: FranchisePhase;
};

export function getFranchiseCalendar(
  date: string,
  springTrainingStart: string,
  openingDay: string,
  regularSeasonEnd: string,
  postseason: import("./loadPostseasonStatus").PostseasonStatus
): FranchiseCalendar {
  const year = Number(date.slice(0, 4));

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isInteger(year) ||
    Number.isNaN(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid franchise calendar date.");
  }

  if (date < openingDay) {
    return {
      season: year,
      phase: date >= springTrainingStart
        ? "spring-training"
        : "offseason",
    };
  }

  if (date <= regularSeasonEnd) {
    return { season: year, phase: "regular-season" };
  }

  if (postseason.status === "completed") {
    if (date <= postseason.endDate) {
      return { season: year, phase: "postseason" };
    }

    return { season: year + 1, phase: "offseason" };
  }

  if (postseason.status === "unknown") {
    throw new Error(
      `World Series status unavailable for ${year}.`
    );
  }

  if (date > `${year}-11-15`) {
    throw new Error(
      `World Series completion cannot be verified for ${year}.`
    );
  }

  return { season: year, phase: "postseason" };
}
