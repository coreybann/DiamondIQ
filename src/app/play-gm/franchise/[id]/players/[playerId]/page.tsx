"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import {
  getFranchise,
  type FranchiseSave,
} from "@/lib/play-gm/franchiseStorage";

import {
  getGameTeamBranding,
} from "@/lib/play-gm/gameTeamBranding";

function money(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value)
    ? "$" + value.toFixed(2) + "M"
    : "Unknown";
}

export default function PlayerProfilePage() {
  const params = useParams<{
    id: string;
    playerId: string;
  }>();

  const [save, setSave] = useState<FranchiseSave | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setSave(null);
    setError("");
    setImageFailed(false);

    getFranchise(params.id)
      .then(result => {
        if (!active) return;

        setSave(result ?? null);
        setLoading(false);
      })
      .catch(err => {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load player profile."
        );

        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params.id, params.playerId]);

  const universe = save?.universe;

  const player = universe?.players.find(
    entry => entry.id === Number(params.playerId)
  );

  const team = universe?.teams.find(
    entry => entry.id === player?.organizationId
  );

  const branding = getGameTeamBranding(team?.id ?? 0);

  const career = player
    ? universe?.playerCareerHistory?.players.find(record => record.identity.playerId === player.id)
    : undefined;

  const base = `/play-gm/franchise/${params.id}`;

  return (
    <main className="gm-content gm-player-profile">
      <Link
        href={`${base}/roster`}
        className="gm-button"
      >
        Back to Roster
      </Link>

      {loading ? (
        <p className="gm-muted mt-6">Loading player profile...</p>
      ) : error || !player ? (
        <div className="gm-panel mt-6 p-6" role="alert">
          {error || "Player not found in this franchise."}
        </div>
      ) : (
        <>
          <section className="gm-panel gm-player-hero">
            <div className="gm-player-portrait">
              {!imageFailed && (
                <img
                  src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_300,q_auto:best/v1/people/${player.id}/headshot/silo/current`}
                  alt={player.name}
                  onError={() => setImageFailed(true)}
                />
              )}

              {imageFailed && (
                <span>
                  {player.name.split(" ").map(
                    name => name[0]
                  ).slice(0, 2).join("")}
                </span>
              )}
            </div>

            <div className="gm-player-identity">
              <p className="gm-eyebrow gm-team-accent">
                Player Profile
              </p>

              <h1 className="gm-heading">{player.name}</h1>

              <p className="gm-muted">
                {team?.name ?? "Free Agent"} · {player.position}
              </p>

              <div className="gm-player-tags">
                <span>Age {player.age ?? "Unknown"}</span>
                <span>Bats: {player.bats || "Unknown"}</span>
                <span>Throws: {player.throws || "Unknown"}</span>
                <span>
                  {player.rosterStatus.replaceAll("-", " ")}
                </span>
              </div>
            </div>

            {branding && (
              <img
                className="gm-player-team-logo"
                src={branding.logoUrl}
                alt={branding.name}
                onError={event => {
                  event.currentTarget.style.visibility = "hidden";
                }}
              />
            )}
          </section>

          <div className="gm-player-metrics">
            {[
              ["Salary", money(player.salaryMillions)],
              ["Contract Status", player.contractStatus || "Unknown"],
              ["40-Man Roster", player.onFortyMan ? "Yes" : "No"],
              ["Active Roster", player.onActiveRoster ? "Yes" : "No"],
            ].map(([label, value]) => (
              <div key={label} className="gm-panel p-5">
                <p className="gm-stat-label">{label}</p>
                <p className="gm-player-metric-value">{value}</p>
              </div>
            ))}
          </div>

          <div className="gm-player-profile-grid">
            <section className="gm-panel p-6">
              <h2 className="gm-section-heading">
                Contract Information
              </h2>

              <dl className="gm-player-facts">
                <dt>Salary source</dt>
                <dd>{player.salaryType}</dd>

                <dt>Contract begins</dt>
                <dd>{player.contractTerms?.startSeason ?? "Unknown"}</dd>

                <dt>Contract expires</dt>
                <dd>{player.contractTerms?.endSeason ?? "Unknown"}</dd>

                <dt>Guaranteed years</dt>
                <dd>{player.contractTerms?.guaranteedYears ?? "Unknown"}</dd>

                <dt>Annual salary</dt>
                <dd>{money(player.contractTerms?.annualSalaryMillions)}</dd>
              </dl>

              {player.minorLeagueContract && (
                <div className="mt-5">
                  <h3 className="font-bold">Minor League Contract</h3>
                  <dl className="gm-player-facts">
                    <dt>Status</dt>
                    <dd>{player.minorLeagueContract.status}</dd>

                    <dt>Minor league salary</dt>
                    <dd>
                      {money(player.minorLeagueContract.minorLeagueSalaryMillions)}
                    </dd>

                    <dt>Major league salary</dt>
                    <dd>
                      {money(player.minorLeagueContract.majorLeagueSalaryMillions)}
                    </dd>
                  </dl>
                </div>
              )}
            </section>

            <section className="gm-panel p-6">
              <h2 className="gm-section-heading">
                Scouting &amp; Development
              </h2>

              <dl className="gm-player-facts">
                <dt>Prospect projection score</dt>
                <dd>{player.prospectProjectionScore ?? "Unavailable"}</dd>

                <dt>Development score</dt>
                <dd>{player.prospectDevelopmentScore ?? "Unavailable"}</dd>

                <dt>Minor league level</dt>
                <dd>{player.minorLeagueLevel ?? "Not assigned"}</dd>
              </dl>

              <Link
                href={`${base}/development`}
                className="gm-button mt-5"
              >
                Player Development Center
              </Link>
            </section>
          </div>

          <section className="gm-panel mt-5 p-6">
            <h2 className="gm-section-heading">
              Franchise Career History
            </h2>

            <p className="gm-muted mt-3">
              {career
                ? "Career history is available in your franchise records."
                : "No career history is currently recorded for this player."}
            </p>

            <Link
              href={`${base}/career`}
              className="gm-button mt-5"
            >
              Career History Center
            </Link>
          </section>

          <section className="gm-panel mt-5 p-6">
            <h2 className="gm-section-heading">
              Recent Transactions
            </h2>

            <div className="gm-player-transactions">
              {(() => {
                const transactions = (universe?.transactions ?? [])
                  .filter(entry => entry.playerIds.includes(player.id))
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 10);

                return transactions.length
                  ? transactions.map(entry => (
                      <div key={entry.id}>
                        <span className="gm-muted">{entry.date}</span>
                        <p>{entry.description}</p>
                      </div>
                    ))
                  : <p className="gm-muted">No recorded transactions.</p>;
              })()}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
