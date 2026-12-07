import Link from "next/link";
import GameEnvironment from "../GameEnvironment";

import FranchiseSelector from "./FranchiseSelector";

export const metadata = {
  title: "New Franchise | Play GM | DiamondIQ",
  description: "Choose your MLB franchise in DiamondIQ Play GM.",
};

type MLBTeam = {
  id: number;
  name: string;
  abbreviation: string;
  division: {
    name: string;
  };
};

async function getTeams(): Promise<MLBTeam[]> {
  const response = await fetch(
    "https://statsapi.mlb.com/api/v1/teams?sportId=1",
    { next: { revalidate: 86400 } }
  );

  if (!response.ok) {
    throw new Error("Unable to load MLB teams");
  }

  const data = await response.json();

  return data.teams;
}

export default async function NewFranchisePage() {
  let teams: MLBTeam[] = [];
  let error = false;

  try {
    teams = await getTeams();
  } catch {
    error = true;
  }

  return (
    <GameEnvironment teamId={0} environment="neutral">
      <main className="gm-content gm-create-screen">
        <div className="gm-save-topbar">
          <Link href="/play-gm" className="gm-button">
            ← Main Menu
          </Link>

          <span className="gm-eyebrow">
            DiamondIQ / Play GM
          </span>
        </div>

        <div className="gm-save-heading">
          <div className="gm-eyebrow">
            New GM Career
          </div>

          <h1 className="gm-heading">
            Choose Your Franchise
          </h1>

          <p className="gm-muted">
            Select an MLB organization and begin
            building your championship contender.
          </p>
        </div>

        {error ? (
          <div className="gm-panel gm-save-error" role="alert">
            MLB team data could not be loaded.
            Please try again later.
          </div>
        ) : (
          <FranchiseSelector teams={teams} />
        )}
      </main>
    </GameEnvironment>
  );
}
