"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getFranchise } from "@/lib/play-gm/franchiseStorage";
import { updateFranchiseUniverse } from "@/lib/play-gm/updateFranchiseUniverse";
import { inviteSpringTrainingPlayer } from "@/lib/play-gm/inviteSpringTrainingPlayer";
import { reassignSpringTrainingPlayer } from "@/lib/play-gm/reassignSpringTrainingPlayer";
import { finalizeOpeningDayRoster } from "@/lib/play-gm/finalizeOpeningDayRoster";

export default function SpringTrainingPage() {
  const params = useParams();
  const id = String(params.id);

  const [franchise, setFranchise] = useState<
    Awaited<ReturnType<typeof getFranchise>>
  >(undefined);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    getFranchise(id)
      .then(setFranchise)
      .catch(err => setError(String(err)))
      .finally(() => setLoading(false));
  }, [id]);

  async function perform(
    action: "invite" | "reassign" | "finalize",
    playerId?: number
  ) {
    if (!franchise?.universe || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const updated = await updateFranchiseUniverse(
        franchise.id,
        universe => {
          if (action === "finalize") {
            return finalizeOpeningDayRoster(
              universe,
              franchise.teamId
            );
          }

          if (playerId === undefined) {
            throw new Error("Player is required.");
          }

          return action === "invite"
            ? inviteSpringTrainingPlayer(
                universe, franchise.teamId, playerId
              )
            : reassignSpringTrainingPlayer(
                universe, franchise.teamId, playerId
              );
        },
        franchise.revision ?? 0
      );

      setFranchise(updated);
      setMessage("Spring training roster updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Roster update failed."
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="p-8">Loading spring training...</p>;

  if (!franchise?.universe) {
    return <p className="p-8">{error || "Franchise not found."}</p>;
  }

  const universe = franchise.universe;
  const spring = universe.springTraining;
  const camp = spring?.camps.find(
    entry => entry.teamId === franchise.teamId
  );

  const players = universe.players.filter(
    player => player.organizationId === franchise.teamId
  );

  const invitedIds = new Set(
    camp?.roster.map(entry => entry.playerId) ?? []
  );

  const active = players.filter(player => player.onActiveRoster);
  const fortyMan = players.filter(player => player.onFortyMan);

  const available = players
    .filter(player =>
      !player.onFortyMan &&
      !player.onActiveRoster &&
      player.rosterStatus === "minor-league" &&
      !invitedIds.has(player.id) &&
      player.name.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) =>
      (b.prospectProjectionScore ?? 0) -
      (a.prospectProjectionScore ?? 0)
    );

  const editable =
    spring &&
    spring.status !== "completed" &&
    universe.currentDate < spring.endDate &&
    camp &&
    !camp.openingDayRosterFinalized;

  return (
    <main className="gm-content gm-spring-workspace space-y-6">
      <Link
        href={"/play-gm/franchise/" + id}
        className="gm-button"
      >
        ← Headquarters
      </Link>

      <header className="gm-spring-header">
        <div>
          <p className="gm-eyebrow">
            {franchise.teamName} · {universe.season}
          </p>
          <h1 className="gm-heading mt-2">
            Spring Training Center
          </h1>
          <p className="gm-muted mt-2">
            Evaluate your camp roster and prepare for Opening Day.
          </p>
        </div>

        <img
          src={`https://www.mlbstatic.com/team-logos/${franchise.teamId}.svg`}
          alt={franchise.teamName}
          className="gm-spring-team-logo"
          onError={event => {
            event.currentTarget.style.visibility = "hidden";
          }}
        />
      </header>

      {error && (
        <p role="alert" className="gm-spring-feedback is-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="gm-spring-feedback is-success">
          {message}
        </p>
      )}

      <div className="gm-spring-metrics">
        {[
          ["Camp Roster", camp?.roster.filter(
            entry => ["invited", "in-camp"].includes(entry.status)
          ).length ?? 0],
          ["Non-Roster Invitees", camp?.roster.filter(
            entry => entry.invitationType === "non-roster" &&
              ["invited", "in-camp"].includes(entry.status)
          ).length ?? 0],
          ["Active Roster", active.length + "/26"],
          ["40-Man Roster", fortyMan.length + "/40"],
        ].map(([label, value]) => (
          <div
            key={label}
            className="gm-panel gm-spring-metric p-5"
          >
            <p className="gm-stat-label">{label}</p>
            <p className="gm-stat-value mt-2">{value}</p>

            {(label === "Active Roster" ||
              label === "40-Man Roster") && (
              <div className="gm-spring-capacity mt-3">
                <div
                  className={
                    label === "Active Roster"
                      ? active.length === 26 ? "is-full" : ""
                      : fortyMan.length === 40 ? "is-full" : ""
                  }
                  style={{
                    width: Math.min(
                      100,
                      label === "Active Roster"
                        ? active.length / 26 * 100
                        : fortyMan.length / 40 * 100
                    ) + "%"
                  }}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      {!spring || !camp ? (
        <section className="gm-panel gm-spring-empty">
          <p className="gm-eyebrow">Training Camp</p>
          <h2 className="gm-section-heading mt-3">
            Awaiting Spring Training
          </h2>
          <p className="gm-muted mt-3">
            Spring training camp has not been initialized.
            Advance the franchise calendar to initialize camp.
          </p>
        </section>
      ) : (
        <>
          <section className="gm-panel gm-spring-schedule p-5">
            <h2 className="gm-section-heading">Camp Schedule</h2>
            <p className="mt-2 text-slate-400">
              {spring.startDate} to {spring.endDate}
            </p>
            <span className={
              "gm-spring-status mt-3 " +
              (spring.status === "active" ? "is-active" : "")
            }>
              {spring.status}
            </span>
            <p className="mt-2">
              Opening Day roster: {
                camp.openingDayRosterFinalized
                  ? "Finalized"
                  : "Not finalized"
              }
            </p>
          </section>

          <section className="gm-panel gm-spring-roster space-y-3 p-5">
            <h2 className="gm-section-heading">Camp Roster</h2>

            {camp.roster.map(entry => {
              const player = players.find(
                player => player.id === entry.playerId
              );

              if (!player) return null;

              return (
                <div
                  key={entry.playerId}
                  className="gm-spring-player-row"
                >
                  <div className="gm-spring-player">
                    <img
                      src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_80,q_auto:best/v1/people/${player.id}/headshot/67/current`}
                      alt=""
                      loading="lazy"
                      onError={event => {
                        event.currentTarget.style.visibility = "hidden";
                      }}
                    />
                    <div>
                      <Link
                        href={"/play-gm/franchise/" + id +
                          "/players/" + player.id}
                        className="gm-spring-player-link"
                      >
                        {player.name}
                      </Link>
                      <p className="gm-muted text-xs mt-1">
                        {player.position} · {entry.invitationType}
                      </p>
                      <span className={
                        "gm-spring-status mt-2 " +
                        (entry.status === "in-camp" ? "is-active" : "")
                      }>
                        {entry.status}
                      </span>
                    </div>
                  </div>

                  {editable &&
                    spring.status === "active" &&
                    entry.status === "in-camp" &&
                    entry.invitationType === "non-roster" && (
                    <button
                      disabled={busy}
                      onClick={() => perform("reassign", player.id)}
                      className="gm-button"
                    >
                      Reassign
                    </button>
                  )}
                </div>
              );
            })}
          </section>

          {editable && (
            <section className="gm-panel gm-spring-invitations space-y-3 p-5">
              <h2 className="gm-section-heading">Non-Roster Invitations</h2>

              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Search minor league players"
                aria-label="Search eligible non-roster invitees"
                className="gm-spring-search"
              />

              <p className="gm-muted text-xs">
                {available.length} eligible players · Showing up to 30
              </p>

              {available.length === 0 && (
                <p className="gm-spring-empty-list">
                  No eligible players match your search.
                </p>
              )}

              {available.slice(0, 30).map(player => (
                <div
                  key={player.id}
                  className="gm-spring-player-row"
                >
                  <div className="gm-spring-player">
                    <img
                      src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_80,q_auto:best/v1/people/${player.id}/headshot/67/current`}
                      alt=""
                      loading="lazy"
                      onError={event => {
                        event.currentTarget.style.visibility = "hidden";
                      }}
                    />
                    <div>
                      <Link
                        href={"/play-gm/franchise/" + id +
                          "/players/" + player.id}
                        className="gm-spring-player-link"
                      >
                        {player.name}
                      </Link>
                      <p className="gm-muted text-xs mt-1">
                        {player.position} · Age {player.age ?? "—"}
                      </p>
                    </div>
                  </div>

                  <button
                    disabled={busy}
                    onClick={() => perform("invite", player.id)}
                    className="gm-button gm-button-primary"
                  >
                    Invite
                  </button>
                </div>
              ))}
            </section>
          )}

          <section className="gm-panel gm-spring-opening-day space-y-3 p-5">
            <h2 className="gm-section-heading">
              Opening Day Preparation
            </h2>

            <div className="gm-spring-readiness">
              <div className="gm-spring-readiness-item">
                <span>Active roster</span>
                <strong className={
                  active.length === 26 ? "is-ready" : ""
                }>
                  {active.length}/26
                </strong>
              </div>
              <div className="gm-spring-readiness-item">
                <span>40-man roster</span>
                <strong>{fortyMan.length}/40</strong>
              </div>
              <div className="gm-spring-readiness-item">
                <span>Opening Day roster</span>
                <strong className={
                  camp.openingDayRosterFinalized ? "is-ready" : ""
                }>
                  {camp.openingDayRosterFinalized
                    ? "Finalized"
                    : "Pending"}
                </strong>
              </div>
            </div>

            <Link
              href={"/play-gm/franchise/" + id + "/roster"}
              className="gm-button"
            >
              Manage MLB roster
            </Link>

            <button
              disabled={
                busy ||
                !editable ||
                spring.status !== "active" ||
                active.length !== 26
              }
              onClick={() => {
                if (window.confirm("Finalize Opening Day roster?")) {
                  perform("finalize");
                }
              }}
              className="gm-button gm-button-primary"
            >
              Finalize Opening Day Roster
            </button>
          </section>
        </>
      )}
    </main>
  );
}
