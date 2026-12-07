"use client";

import {
  useMemo,
  useState,
  type CSSProperties,
} from "react";

import Link from "next/link";

import {
  getGameTeamBranding,
  getGameTeamCSSVariables,
} from "@/lib/play-gm/gameTeamBranding";
import { CheckCircle2, Search, ShieldCheck } from "lucide-react";
import { saveFranchise } from "@/lib/play-gm/franchiseStorage";
import { loadStartingUniverse } from "@/lib/play-gm/loadStartingUniverse";

type MLBTeam = {
  id: number;
  name: string;
  abbreviation: string;
  division: {
    name: string;
  };
};

const divisionOrder = [
  "American League East",
  "American League Central",
  "American League West",
  "National League East",
  "National League Central",
  "National League West",
];

export default function FranchiseSelector({
  teams,
}: {
  teams: MLBTeam[];
}) {
  const [franchiseName, setFranchiseName] = useState("");
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [league, setLeague] = useState("All");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const selectedTeam = teams.find((team) => team.id === selectedId);

  async function handleCreateFranchise() {
    if (!selectedTeam || saving || createdId) return;

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const creationTime = new Date();
      const now = creationTime.toISOString();

      // Use the franchise creator's local calendar date, not UTC.
      const startDate = [
        creationTime.getFullYear(),
        String(creationTime.getMonth() + 1).padStart(2, "0"),
        String(creationTime.getDate()).padStart(2, "0"),
      ].join("-");

      // Every franchise receives an independent MLB universe.
      const { universe, phase } = await loadStartingUniverse(startDate);

      const franchiseId = crypto.randomUUID();

      await saveFranchise({
        id: franchiseId,
        name: franchiseName.trim() ||
          `${selectedTeam.name} Franchise`,
        teamId: selectedTeam.id,
        teamName: selectedTeam.name,
        teamAbbreviation: selectedTeam.abbreviation,
        currentDate: universe.currentDate,
        currentSeason: universe.season,
        phase,
        createdAt: now,
        updatedAt: now,
        universe,
      });

      setCreatedId(franchiseId);
      setMessage(`${selectedTeam.name} franchise created successfully!`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create franchise."
      );
    } finally {
      setSaving(false);
    }
  }

  const filteredTeams = useMemo(() => {
    return teams.filter((team) => {
      const matchesSearch =
        team.name.toLowerCase().includes(search.toLowerCase()) ||
        team.abbreviation.toLowerCase().includes(search.toLowerCase());

      const matchesLeague =
        league === "All" || team.division?.name.startsWith(league);

      return matchesSearch && matchesLeague;
    });
  }, [teams, search, league]);

  const selectedBranding = selectedTeam
    ? getGameTeamBranding(selectedTeam.id)
    : null;

  const previewVariables =
    getGameTeamCSSVariables(
      selectedTeam?.id ?? 0
    ) as CSSProperties;

  return (
    <div className="gm-team-selection">

      <div className="gm-team-browser">
        <div className="gm-team-filters">
          <div className="gm-team-search">
            <Search size={18} />

            <input
              value={search}
              onChange={event =>
                setSearch(event.target.value)
              }
              placeholder="Search franchises..."
              aria-label="Search MLB franchises"
              className="gm-game-input"
            />
          </div>

          <select
            value={league}
            onChange={event =>
              setLeague(event.target.value)
            }
            aria-label="Filter by league"
            className="gm-game-input"
          >
            <option value="All">All Leagues</option>
            <option value="American League">
              American League
            </option>
            <option value="National League">
              National League
            </option>
          </select>
        </div>

        <p className="gm-team-result-count">
          Showing {filteredTeams.length} of {teams.length}
          {" "}MLB franchises
        </p>

        {divisionOrder.map(division => {
          const divisionTeams = filteredTeams
            .filter(team =>
              team.division?.name === division
            )
            .sort((a, b) =>
              a.name.localeCompare(b.name)
            );

          if (divisionTeams.length === 0) return null;

          return (
            <section
              key={division}
              className="gm-team-division"
            >
              <h2 className="gm-section-heading">
                {division}
              </h2>

              <div className="gm-team-grid">
                {divisionTeams.map(team => {
                  const selected =
                    selectedId === team.id;

                  const branding =
                    getGameTeamBranding(team.id);

                  const variables =
                    getGameTeamCSSVariables(
                      team.id
                    ) as CSSProperties;

                  return (
                    <button
                      key={team.id}
                      type="button"
                      disabled={saving || !!createdId}
                      onClick={() => {
                        setSelectedId(team.id);
                        setFranchiseName(
                          `${team.name} Franchise`
                        );
                        setMessage("");
                        setError("");
                      }}
                      aria-pressed={selected}
                      style={variables}
                      className={
                        "gm-team-card" +
                        (selected
                          ? " gm-team-card-selected"
                          : "")
                      }
                    >
                      <div className="gm-team-stripe" />

                      {selected && (
                        <CheckCircle2
                          size={19}
                          className="gm-team-selected-icon"
                        />
                      )}

                      <div className="gm-team-card-logo">
                        <span aria-hidden="true">
                          {team.abbreviation}
                        </span>

                        <img
                          src={
                            branding?.logoUrl ??
                            `https://www.mlbstatic.com/team-logos/${team.id}.svg`
                          }
                          alt=""
                          onError={event => {
                            event.currentTarget.style.display =
                              "none";
                          }}
                        />
                      </div>

                      <strong>{team.name}</strong>

                      <span className="gm-team-card-abbr">
                        {team.abbreviation}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}

        {filteredTeams.length === 0 && (
          <div className="gm-panel gm-save-empty">
            No MLB franchises match your search.
          </div>
        )}
      </div>

      <aside
        className="gm-team-preview"
        style={previewVariables}
      >
        <div className="gm-team-stripe" />

        <div className="gm-team-preview-content">
          <div className="gm-eyebrow">
            Franchise Preview
          </div>

          {selectedTeam ? (
            <>
              <div className="gm-team-preview-logo">
                <span aria-hidden="true">
                  {selectedTeam.abbreviation}
                </span>

                <img
                  key={selectedTeam.id}
                  src={
                    selectedBranding?.logoUrl ??
                    `https://www.mlbstatic.com/team-logos/${selectedTeam.id}.svg`
                  }
                  alt={`${selectedTeam.name} logo`}
                  onError={event => {
                    event.currentTarget.style.display =
                      "none";
                  }}
                />
              </div>

              <h2 className="gm-section-heading">
                {selectedTeam.name}
              </h2>

              <p className="gm-muted">
                {selectedTeam.division?.name}
              </p>

              <div className="gm-team-preview-details">
                <div>
                  <span className="gm-stat-label">
                    Home Stadium
                  </span>
                  <strong>
                    {selectedBranding?.stadium ??
                      "Unavailable"}
                  </strong>
                </div>

                <div>
                  <span className="gm-stat-label">
                    Location
                  </span>
                  <strong>
                    {selectedBranding?.city ??
                      "Unavailable"}
                  </strong>
                </div>

                <div>
                  <span className="gm-stat-label">
                    Starting Date
                  </span>
                  <strong>
                    Current Local Date
                  </strong>
                </div>

                <div>
                  <span className="gm-stat-label">
                    Opposing Front Offices
                  </span>
                  <strong>29 AI GMs</strong>
                </div>
              </div>

              <label className="gm-franchise-name-label">
                Franchise Name

                <input
                  value={franchiseName}
                  onChange={event =>
                    setFranchiseName(event.target.value)
                  }
                  disabled={saving || !!createdId}
                  maxLength={100}
                  className="gm-game-input"
                />
              </label>
            </>
          ) : (
            <div className="gm-team-preview-empty">
              <ShieldCheck size={52} />

              <h2 className="gm-section-heading">
                Select Your Franchise
              </h2>

              <p className="gm-muted">
                Choose a team to preview your
                new organization.
              </p>
            </div>
          )}

          {createdId ? (
            <Link
              href={`/play-gm/franchise/${createdId}`}
              className="gm-button gm-button-primary gm-create-action"
            >
              Enter Front Office →
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleCreateFranchise}
              disabled={!selectedTeam || saving}
              className="gm-button gm-button-primary gm-create-action"
            >
              {saving
                ? "Initializing MLB Universe..."
                : "Create Franchise →"}
            </button>
          )}

          {message && (
            <p role="status" className="gm-create-success">
              {message}
            </p>
          )}

          {error && (
            <p role="alert" className="gm-create-error">
              {error}
            </p>
          )}

          <p className="gm-create-note">
            Each franchise has its own independent
            MLB universe and browser-based save.
          </p>
        </div>
      </aside>
    </div>
  );
}
