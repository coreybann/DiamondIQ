"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import * as storage from "@/lib/play-gm/franchiseStorage";

import type {
  GMAwardResult,
  GMAwardLeague,
  GMLeagueLeader,
  GMAllStarState,
} from "@/lib/play-gm/awardsTypes";

type FranchiseSave = NonNullable<
  Awaited<ReturnType<typeof storage.getFranchise>>
>;

type Tab =
  | "Awards"
  | "League Leaders"
  | "All-Star Game"
  | "History";

const tabs: Tab[] = [
  "Awards",
  "League Leaders",
  "All-Star Game",
  "History",
];

const awardLabels: Record<string, string> = {
  "mvp": "Most Valuable Player",
  "cy-young": "Cy Young",
  "rookie-of-the-year": "Rookie of the Year",
  "silver-slugger": "Silver Slugger",
  "gold-glove": "Gold Glove",
};

const categoryLabels: Record<string, string> = {
  "batting-average": "Batting Average",
  "home-runs": "Home Runs",
  "runs-batted-in": "Runs Batted In",
  "hits": "Hits",
  "runs": "Runs",
  "on-base-percentage": "On-Base Percentage",
  "slugging-percentage": "Slugging Percentage",
  "ops": "OPS",
  "strikeouts": "Pitching Strikeouts",
  "innings-pitched": "Innings Pitched",
  "era": "ERA",
  "whip": "WHIP",
  "wins": "Wins",
  "saves": "Saves",
};

function formatValue(row: GMLeagueLeader): string {
  if (row.category === "innings-pitched") {
    const outs = Math.round(row.value * 3);

    return Math.floor(outs / 3) +
      "." + (outs % 3);
  }

  if ([
    "batting-average",
    "slugging-percentage",
    "on-base-percentage",
    "ops",
  ].includes(row.category)) {
    return row.value.toFixed(3);
  }

  if (["whip", "era"].includes(row.category)) {
    return row.value.toFixed(2);
  }

  return row.value.toLocaleString();
}

export default function AwardsPage() {
  const params = useParams<{ id: string }>();

  const [save, setSave] =
    useState<FranchiseSave | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("Awards");

  const [league, setLeague] =
    useState<GMAwardLeague>("AL");

  const [historySeason, setHistorySeason] =
    useState<number | null>(null);

  const [expandedAward, setExpandedAward] =
    useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError("");

    storage.getFranchise(params.id)
      .then(result => {
        if (!cancelled) {
          setSave(result ?? null);
        }
      })
      .catch(reason => {
        if (!cancelled) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Unable to load franchise."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  const universe = save?.universe;
  const awards = universe?.awards;

  const archives = [
    ...(universe?.awardsHistory?.seasons ?? []),
  ].sort((a, b) => b.season - a.season);

  const archive = archives.find(
    row => row.season === historySeason
  ) ?? archives[0];

  function teamName(teamId: number): string {
    return universe?.teams.find(
      team => team.id === teamId
    )?.abbreviation ?? "Team " + teamId;
  }

  function playerName(playerId: number): string {
    return universe?.players.find(
      player => player.id === playerId
    )?.name ??
      universe?.playerCareerHistory?.players.find(
        player =>
          player.identity.playerId === playerId
      )?.identity.name ??
      "Player " + playerId;
  }

  function renderAwards(results: GMAwardResult[]) {
    const filtered = results.filter(
      row => row.league === league
    );

    if (!filtered.length) {
      return (
        <p className="py-8 text-sm text-slate-400">
          No award winners have been recorded.
        </p>
      );
    }

    return (
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map(award => (
          <article
            key={award.id}
            className="gm-panel gm-award-card p-5"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
              {awardLabels[award.awardType]}
              {award.position
                ? " · " + award.position
                : ""}
            </p>

            <div className="gm-award-winner mt-4">
              <img
                src={`https://www.mlbstatic.com/team-logos/${award.winnerTeamId}.svg`}
                alt=""
                onError={event => {
                  event.currentTarget.style.visibility = "hidden";
                }}
              />
              <div>
                <p className="gm-award-winner-label">
                  Award Winner
                </p>
                <h3 className="text-xl font-bold text-white">
                  {award.winnerPlayerName}
                </h3>
              </div>
            </div>

            <p className="mt-1 text-sm text-slate-400">
              {teamName(award.winnerTeamId)}
              {" · "}
              {award.announcedDate}
            </p>

            <button
              type="button"
              onClick={() =>
                setExpandedAward(
                  expandedAward === award.id
                    ? null
                    : award.id
                )
              }
              className="gm-button mt-4"
            >
              {expandedAward === award.id
                ? "Hide voting results"
                : "View voting results"}
            </button>

            {expandedAward === award.id && (
              <div className="mt-4 overflow-x-auto">
                <table className="gm-table w-full text-left text-xs">
                  <thead className="text-slate-400">
                    <tr>
                      <th className="pb-2">Rank</th>
                      <th className="pb-2">Player</th>
                      <th className="pb-2">1st</th>
                      <th className="pb-2">Points</th>
                    </tr>
                  </thead>

                  <tbody>
                    {award.votingResults.map(row => (
                      <tr
                        key={row.playerId}
                        className="border-t border-white/10"
                      >
                        <td className="py-2">
                          {row.rank}
                        </td>
                        <td>
                          {universe?.players.some(
                            player => player.id === row.playerId
                          ) ? (
                            <Link
                              href={"/play-gm/franchise/" + params.id +
                                "/players/" + row.playerId}
                              className="gm-media-link"
                            >
                              {playerName(row.playerId)}
                            </Link>
                          ) : playerName(row.playerId)}
                        </td>
                        <td>{row.firstPlaceVotes}</td>
                        <td>{row.totalPoints}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        ))}
      </div>
    );
  }

  function renderLeaders(rows: GMLeagueLeader[]) {
    const filtered = rows.filter(
      row => row.league === league
    );

    const categories = [
      ...new Set(
        filtered.map(row => row.category)
      ),
    ];

    if (!categories.length) {
      return (
        <p className="py-8 text-sm text-slate-400">
          No statistical leaders have been recorded.
        </p>
      );
    }

    return (
      <div className="grid gap-4 lg:grid-cols-2">
        {categories.map(category => (
          <article
            key={category}
            className="gm-panel gm-leader-card p-5"
          >
            <h3 className="gm-section-heading mb-4">
              {categoryLabels[category] ?? category}
            </h3>

            <table className="gm-table w-full text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="pb-2">Rank</th>
                  <th className="pb-2">Player</th>
                  <th className="pb-2">Team</th>
                  <th className="pb-2 text-right">
                    Value
                  </th>
                </tr>
              </thead>

              <tbody>
                {filtered
                  .filter(row =>
                    row.category === category
                  )
                  .sort((a, b) => a.rank - b.rank)
                  .map(row => (
                    <tr
                      key={row.playerId}
                      className={
                        "border-t border-white/10 " +
                        (row.rank === 1 ? "gm-leader-first" : "")
                      }
                    >
                      <td className="py-2">
                        {row.rank}
                      </td>
                      <td>
                        <div className="gm-leader-player">
                          <img
                            src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_80,q_auto:best/v1/people/${row.playerId}/headshot/67/current`}
                            alt=""
                            loading="lazy"
                            onError={event => {
                              event.currentTarget.style.visibility = "hidden";
                            }}
                          />
                          {universe?.players.some(
                            player => player.id === row.playerId
                          ) ? (
                            <Link
                              href={"/play-gm/franchise/" + params.id +
                                "/players/" + row.playerId}
                              className="gm-media-link"
                            >
                              {row.playerName}
                            </Link>
                          ) : row.playerName}
                        </div>
                      </td>
                      <td>{teamName(row.teamId)}</td>
                      <td className="text-right font-semibold tabular-nums">
                        {formatValue(row)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </article>
        ))}
      </div>
    );
  }

  function renderAllStar(state?: GMAllStarState) {
    if (!state) {
      return (
        <p className="py-8 text-sm text-slate-400">
          All-Star information is not yet available.
        </p>
      );
    }

    const result = state.result;

    const selections = state.selections.filter(
      row => row.league === league
    );

    const roles = [
      "starter",
      "reserve",
      "pitcher",
    ] as const;

    return (
      <div className="space-y-6">
        <section className="gm-panel gm-all-star-feature p-6">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
            {state.season} All-Star Game
          </p>

          <p className="mt-2 text-sm text-slate-300">
            {state.gameDate ?? "Date not scheduled"}
            {" · "}
            {state.hostTeamId !== null
              ? teamName(state.hostTeamId)
              : "Host TBD"}
          </p>

          {result ? (
            <>
              <div className="gm-all-star-scoreboard my-6 grid grid-cols-3 items-center text-center">
                <div>
                  <p className="text-sm text-slate-400">
                    American League
                  </p>
                  <p className="gm-all-star-score">
                    {result.americanLeagueRuns}
                  </p>
                </div>

                <p className="text-xs font-bold text-slate-400">
                  FINAL
                </p>

                <div>
                  <p className="text-sm text-slate-400">
                    National League
                  </p>
                  <p className="gm-all-star-score">
                    {result.nationalLeagueRuns}
                  </p>
                </div>
              </div>

              <p className="text-center text-sm text-amber-300">
                MVP: {result.mvpPlayerId !== null
                  ? playerName(result.mvpPlayerId)
                  : "Not recorded"}
              </p>

              <p className="mt-2 text-center text-xs text-slate-400">
                {result.innings} innings
              </p>
            </>
          ) : (
            <p className="mt-4 text-sm text-slate-400">
              Status: {state.status.replaceAll("-", " ")}
            </p>
          )}
        </section>

        {roles.map(role => (
          <section
            key={role}
            className="gm-panel gm-all-star-roster p-5"
          >
            <h3 className="mb-4 font-bold capitalize text-white">
              {role === "starter"
                ? "Starting Lineup"
                : role === "reserve"
                  ? "Reserve Hitters"
                  : "Pitching Staff"}
            </h3>

            {selections.filter(
              row => row.role === role
            ).length === 0 ? (
              <p className="text-sm text-slate-400">
                No selections recorded.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="gm-table w-full text-left text-sm">
                  <thead className="text-xs text-slate-400">
                    <tr>
                      <th className="pb-2">Player</th>
                      <th className="pb-2">Team</th>
                      <th className="pb-2">Position</th>
                      <th className="pb-2">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selections
                      .filter(row => row.role === role)
                      .map(row => (
                        <tr
                          key={row.playerId}
                          className="border-t border-white/10"
                        >
                          <td className="py-3">
                            <div className="gm-leader-player">
                              <img
                                src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_80,q_auto:best/v1/people/${row.playerId}/headshot/67/current`}
                                alt=""
                                loading="lazy"
                                onError={event => {
                                  event.currentTarget.style.visibility = "hidden";
                                }}
                              />
                              {universe?.players.some(
                                player => player.id === row.playerId
                              ) ? (
                                <Link
                                  href={"/play-gm/franchise/" + params.id +
                                    "/players/" + row.playerId}
                                  className="gm-media-link"
                                >
                                  {row.playerName}
                                </Link>
                              ) : row.playerName}
                            </div>
                          </td>
                          <td>{teamName(row.teamId)}</td>
                          <td>{row.position}</td>
                          <td className="capitalize">
                            {row.status}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </div>
    );
  }

  return (
    <main className="gm-awards-workspace">
      <div className="gm-content">
        <Link
          href={"/play-gm/franchise/" + params.id}
          className="gm-button"
        >
          Back to Franchise Headquarters
        </Link>

        <header className="my-8">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
            League Honors
          </p>

          <h1 className="gm-heading mt-2">
            Awards Center
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            {save?.teamName ?? "Franchise"}
            {universe ? " · " + universe.season : ""}
          </p>
        </header>

        {loading ? (
          <p>Loading awards...</p>
        ) : error ? (
          <p className="text-red-300">{error}</p>
        ) : !universe ? (
          <p>Franchise universe is not initialized.</p>
        ) : (
          <>
            <nav className="mb-6 flex flex-wrap gap-2">
              {tabs.map(item => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTab(item)}
                  className={
                    "gm-media-tab " +
                    (tab === item ? "is-active" : "")
                  }
                >
                  {item}
                </button>
              ))}
            </nav>

            <div className="mb-6 flex gap-2">
              {(["AL", "NL"] as const).map(item => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setLeague(item)}
                  className={
                    "gm-media-league " +
                    (league === item ? "is-active" : "")
                  }
                >
                  {item === "AL"
                    ? "American League"
                    : "National League"}
                </button>
              ))}
            </div>

            {!awards && tab !== "History" && (
              <p className="mb-6 rounded-xl border border-white/10 p-4 text-sm text-slate-400">
                Awards tracking has not been initialized
                for this season.
              </p>
            )}

            {tab === "Awards" && (
              <>
                <p className="mb-5 text-sm text-slate-400">
                  Season awards are based on simulated
                  performance and voting.
                </p>

                {renderAwards(awards?.results ?? [])}
              </>
            )}

            {tab === "League Leaders" && (
              <>
                <p className="mb-5 text-sm text-slate-400">
                  Only available and qualified statistics
                  are displayed.
                </p>

                {renderLeaders(
                  awards?.leagueLeaders ?? []
                )}
              </>
            )}

            {tab === "All-Star Game" &&
              renderAllStar(awards?.allStar)}

            {tab === "History" && (
              <>
                {archives.length === 0 ? (
                  <p className="py-8 text-sm text-slate-400">
                    No completed awards seasons archived.
                  </p>
                ) : (
                  <div className="space-y-8">
                    <select
                      aria-label="Archived season"
                      value={archive?.season ?? ""}
                      onChange={event =>
                        setHistorySeason(
                          Number(event.target.value)
                        )
                      }
                      className="gm-media-control"
                    >
                      {archives.map(row => (
                        <option
                          key={row.season}
                          value={row.season}
                        >
                          {row.season} Season
                        </option>
                      ))}
                    </select>

                    {archive && (
                      <>
                        <h2 className="text-xl font-bold">
                          {archive.season} Award Winners
                        </h2>

                        {renderAwards(archive.results)}

                        <h2 className="text-xl font-bold">
                          Statistical Leaders
                        </h2>

                        {renderLeaders(
                          archive.leagueLeaders
                        )}

                        <h2 className="text-xl font-bold">
                          All-Star Game
                        </h2>

                        {renderAllStar(archive.allStar)}
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
