import type {
  GMPostseasonLeague,
} from "./postseasonTypes";

export type GMPostseasonDivision = {
  id: number;
  name: string;
  league: GMPostseasonLeague;
  teamIds: readonly number[];
};

export const MLB_POSTSEASON_DIVISIONS:
  readonly GMPostseasonDivision[] = [
    {
      id: 201,
      name: "AL East",
      league: "AL",
      teamIds: [110, 111, 139, 141, 147],
    },
    {
      id: 202,
      name: "AL Central",
      league: "AL",
      teamIds: [114, 116, 118, 142, 145],
    },
    {
      id: 200,
      name: "AL West",
      league: "AL",
      teamIds: [108, 117, 133, 136, 140],
    },
    {
      id: 204,
      name: "NL East",
      league: "NL",
      teamIds: [120, 121, 143, 144, 146],
    },
    {
      id: 205,
      name: "NL Central",
      league: "NL",
      teamIds: [112, 113, 134, 138, 158],
    },
    {
      id: 203,
      name: "NL West",
      league: "NL",
      teamIds: [109, 115, 119, 135, 137],
    },
  ];

export function getPostseasonTeamDivision(
  teamId: number
): GMPostseasonDivision {
  const division =
    MLB_POSTSEASON_DIVISIONS.find(
      item => item.teamIds.includes(teamId)
    );

  if (!division) {
    throw new Error(
      `Unknown MLB organization: ${teamId}.`
    );
  }

  return division;
}
