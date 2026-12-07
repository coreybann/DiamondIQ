export type GMGameTeamBranding = {
  teamId: number;
  abbreviation: string;
  name: string;
  city: string;
  stadium: string;
  primary: string;
  secondary: string;
  accent: string;
  logoUrl: string;
};

type BrandingEntry = [
  number,
  string,
  string,
  string,
  string,
  string,
  string,
  string
];

const entries: BrandingEntry[] = [
  [108, "LAA", "Los Angeles Angels", "Anaheim", "Angel Stadium", "#BA0021", "#003263", "#FF526D"],
  [109, "AZ", "Arizona Diamondbacks", "Phoenix", "Chase Field", "#A71930", "#E3D4AD", "#E3D4AD"],
  [110, "BAL", "Baltimore Orioles", "Baltimore", "Oriole Park at Camden Yards", "#DF4601", "#000000", "#FF792F"],
  [111, "BOS", "Boston Red Sox", "Boston", "Fenway Park", "#BD3039", "#0C2340", "#F56870"],
  [112, "CHC", "Chicago Cubs", "Chicago", "Wrigley Field", "#0E3386", "#CC3433", "#729DFF"],
  [113, "CIN", "Cincinnati Reds", "Cincinnati", "Great American Ball Park", "#C6011F", "#000000", "#FF596D"],
  [114, "CLE", "Cleveland Guardians", "Cleveland", "Progressive Field", "#00385D", "#E50022", "#FF596D"],
  [115, "COL", "Colorado Rockies", "Denver", "Coors Field", "#33006F", "#C4CED4", "#B39DDB"],
  [116, "DET", "Detroit Tigers", "Detroit", "Comerica Park", "#0C2340", "#FA4616", "#FF794D"],
  [117, "HOU", "Houston Astros", "Houston", "Daikin Park", "#002D62", "#EB6E1F", "#FF9B52"],
  [118, "KC", "Kansas City Royals", "Kansas City", "Kauffman Stadium", "#004687", "#BD9B60", "#D5B36B"],
  [119, "LAD", "Los Angeles Dodgers", "Los Angeles", "Dodger Stadium", "#005A9C", "#FFFFFF", "#72B9FF"],
  [120, "WSH", "Washington Nationals", "Washington", "Nationals Park", "#AB0003", "#14225A", "#FF6666"],
  [121, "NYM", "New York Mets", "Queens", "Citi Field", "#002D72", "#FF5910", "#FF884D"],
  [133, "ATH", "Athletics", "West Sacramento", "Sutter Health Park", "#003831", "#EFB21E", "#EFB21E"],
  [134, "PIT", "Pittsburgh Pirates", "Pittsburgh", "PNC Park", "#27251F", "#FDB827", "#FDB827"],
  [135, "SD", "San Diego Padres", "San Diego", "Petco Park", "#2F241D", "#FFC425", "#FFC425"],
  [136, "SEA", "Seattle Mariners", "Seattle", "T-Mobile Park", "#0C2C56", "#005C5C", "#58C9BC"],
  [137, "SF", "San Francisco Giants", "San Francisco", "Oracle Park", "#FD5A1E", "#27251F", "#FF8A50"],
  [138, "STL", "St. Louis Cardinals", "St. Louis", "Busch Stadium", "#C41E3A", "#0C2340", "#FF667D"],
  [139, "TB", "Tampa Bay Rays", "St. Petersburg", "Tropicana Field", "#092C5C", "#8FBCE6", "#8FBCE6"],
  [140, "TEX", "Texas Rangers", "Arlington", "Globe Life Field", "#003278", "#C0111F", "#72A7FF"],
  [141, "TOR", "Toronto Blue Jays", "Toronto", "Rogers Centre", "#134A8E", "#1D2D5C", "#76B6FF"],
  [142, "MIN", "Minnesota Twins", "Minneapolis", "Target Field", "#002B5C", "#D31145", "#FF6688"],
  [143, "PHI", "Philadelphia Phillies", "Philadelphia", "Citizens Bank Park", "#E81828", "#002D72", "#FF6974"],
  [144, "ATL", "Atlanta Braves", "Atlanta", "Truist Park", "#13274F", "#CE1141", "#D5B36B"],
  [145, "CWS", "Chicago White Sox", "Chicago", "Rate Field", "#27251F", "#C4CED4", "#C4CED4"],
  [146, "MIA", "Miami Marlins", "Miami", "loanDepot park", "#00A3E0", "#EF3340", "#57D2FF"],
  [147, "NYY", "New York Yankees", "Bronx", "Yankee Stadium", "#003087", "#C4CED4", "#C4CED4"],
  [158, "MIL", "Milwaukee Brewers", "Milwaukee", "American Family Field", "#12284B", "#FFC52F", "#FFC52F"],
];

const branding = new Map<number, GMGameTeamBranding>(
  entries.map(
    ([
      teamId,
      abbreviation,
      name,
      city,
      stadium,
      primary,
      secondary,
      accent,
    ]) => [
      teamId,
      {
        teamId,
        abbreviation,
        name,
        city,
        stadium,
        primary,
        secondary,
        accent,
        logoUrl:
          "https://www.mlbstatic.com/team-logos/" +
          teamId + ".svg",
      },
    ]
  )
);

export function getGameTeamBranding(
  teamId: number
): GMGameTeamBranding | null {
  const team = branding.get(teamId);
  return team ? { ...team } : null;
}

export function getAllGameTeamBranding():
  GMGameTeamBranding[] {
  return [...branding.values()]
    .map(team => ({ ...team }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function gameHexToRGB(hex: string): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) {
    throw new Error("Invalid team color.");
  }

  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ].join(", ");
}

export function getGameTeamCSSVariables(
  teamId: number
): Record<string, string> {
  const team = getGameTeamBranding(teamId);

  const primary = team?.primary ?? "#132448";
  const secondary = team?.secondary ?? "#192431";
  const accent = team?.accent ?? "#D5B36B";

  return {
    "--gm-primary": primary,
    "--gm-secondary": secondary,
    "--gm-accent": accent,
    "--gm-primary-rgb": gameHexToRGB(primary),
    "--gm-secondary-rgb": gameHexToRGB(secondary),
    "--gm-accent-rgb": gameHexToRGB(accent),
  };
}
