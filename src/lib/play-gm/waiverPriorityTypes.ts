export type GMWaiverTeamStanding = {
  teamId: number;
  season: number;
  wins: number;
  losses: number;
};

export type GMWaiverPriorityEntry = {
  teamId: number;
  priority: number;
  season: number;
  wins: number;
  losses: number;
  winningPercentage: number;
  previousSeasonWinningPercentage: number | null;
};

export type GMWaiverPriorityResult = {
  currentDate: string;
  referenceSeason: number;
  referencePeriod:
    | "previous-season"
    | "current-season";
  rankings: GMWaiverPriorityEntry[];
};
