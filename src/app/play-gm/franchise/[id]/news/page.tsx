"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import * as storage from "@/lib/play-gm/franchiseStorage";

import {
  updateFranchiseUniverse,
} from "@/lib/play-gm/updateFranchiseUniverse";

import {
  initializeLeagueNews,
  getLeagueNewsArticles,
  markLeagueNewsArticleRead,
  markAllLeagueNewsRead,
  countUnreadLeagueNews,
} from "@/lib/play-gm/manageLeagueNews";

import {
  GM_LEAGUE_NEWS_CATEGORIES,
  type GMLeagueNewsCategory,
  type GMLeagueRumorStatus,
} from "@/lib/play-gm/leagueNewsTypes";

type FranchiseSave = NonNullable<
  Awaited<ReturnType<typeof storage.getFranchise>>
>;

type Tab = "news" | "rumors" | "history";

function formatLabel(value: string): string {
  return value
    .split("-")
    .map(word =>
      word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join(" ");
}

export default function LeagueNewsPage() {
  const params = useParams<{id: string}>();

  const [save, setSave] =
    useState<FranchiseSave | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [tab, setTab] = useState<Tab>("news");
  const [search, setSearch] = useState("");
  const [team, setTeam] = useState("all");
  const [category, setCategory] = useState("all");
  const [season, setSeason] = useState("all");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const [rumorStatus, setRumorStatus] =
    useState<"all" | GMLeagueRumorStatus>("all");

  const [visibleCount, setVisibleCount] =
    useState(30);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const result = await storage.getFranchise(
          params.id
        );

        if (!cancelled) {
          setSave(result ?? null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load league news."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  useEffect(() => {
    setVisibleCount(30);
  }, [
    tab,
    search,
    team,
    category,
    season,
    unreadOnly,
    rumorStatus,
  ]);

  async function markRead(articleId?: string) {
    if (!save || saving) return;

    setSaving(true);
    setError("");

    try {
      await updateFranchiseUniverse(
        save.id,
        universe => {
          const initialized =
            initializeLeagueNews(universe);

          const state = initialized.leagueNews!;

          return {
            ...initialized,
            leagueNews: articleId
              ? markLeagueNewsArticleRead(
                  state,
                  articleId
                )
              : markAllLeagueNewsRead(state),
          };
        },
        save.revision
      );

      const refreshed =
        await storage.getFranchise(save.id);

      setSave(refreshed ?? null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update news."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="p-8 text-slate-300">
        Loading League News Center...
      </main>
    );
  }

  if (!save?.universe) {
    return (
      <main className="p-8 text-slate-300">
        {error || "Franchise unavailable."}
      </main>
    );
  }

  const universe = initializeLeagueNews(
    save.universe
  );

  const state = universe.leagueNews!;

  const unread = countUnreadLeagueNews(state);

  const readIds = new Set(
    state.readArticleIds
  );

  const teamNames = new Map(
    universe.teams.map(row => [
      row.id,
      row.name,
    ])
  );

  const playerNames = new Map(
    universe.players.map(row => [
      row.id,
      row.name,
    ])
  );

  for (
    const career of
    universe.playerCareerHistory?.players ?? []
  ) {
    if (!playerNames.has(career.identity.playerId)) {
      playerNames.set(
        career.identity.playerId,
        career.identity.name
      );
    }
  }

  const seasons = [...new Set([
    universe.season,
    ...state.articles.map(row => row.season),
    ...state.rumors.map(row => row.season),
  ])].sort((a, b) => b - a);

  const articles = getLeagueNewsArticles(
    state,
    {
      teamId: team === "all"
        ? undefined
        : Number(team),
      category: category === "all"
        ? undefined
        : category as GMLeagueNewsCategory,
      season: season === "all"
        ? undefined
        : Number(season),
      unreadOnly,
      search,
    }
  );

  const rumors = state.rumors.filter(row => {
    if (
      tab === "rumors" &&
      row.status !== "active"
    ) return false;

    if (
      tab === "history" &&
      row.status === "active"
    ) return false;

    if (
      rumorStatus !== "all" &&
      row.status !== rumorStatus
    ) return false;

    if (
      season !== "all" &&
      row.season !== Number(season)
    ) return false;

    if (
      team !== "all" &&
      row.currentTeamId !== Number(team) &&
      !row.interestedTeamIds.includes(Number(team))
    ) return false;

    if (
      category !== "all" &&
      row.category !== category
    ) return false;

    const searchable = [
      playerNames.get(row.playerId),
      teamNames.get(row.currentTeamId ?? -1),
      ...row.interestedTeamIds.map(
        id => teamNames.get(id)
      ),
      formatLabel(row.category),
    ].join(" ").toLowerCase();

    return searchable.includes(
      search.trim().toLowerCase()
    );
  }).sort(
    (a, b) =>
      b.createdDate.localeCompare(a.createdDate) ||
      b.credibility - a.credibility
  );

  const activeRumors = state.rumors.filter(
    row => row.status === "active"
  ).length;

  const control =
    "gm-media-control";

  return (
    <main className="gm-content gm-news-workspace space-y-6">
      <Link
        href={"/play-gm/franchise/" + params.id}
        className="gm-button"
      >
        Back to Front Office
      </Link>

      <header className="gm-panel gm-news-header p-7">
        <p className="gm-eyebrow">
          MLB League Coverage
        </p>
        <h1 className="gm-heading mt-2">
          League News Center
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {save.teamName} · {universe.currentDate}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["News Articles", state.articles.length],
            ["Unread", unread],
            ["Active Rumors", activeRumors],
            ["Resolved Rumors", state.rumors.length - activeRumors],
          ].map(([label, value]) => (
            <div
              key={label}
              className="gm-news-metric p-4"
            >
              <p className="text-xs text-slate-400">
                {label}
              </p>
              <p className="mt-1 text-2xl font-bold">
                {value}
              </p>
            </div>
          ))}
        </div>
      </header>

      {error && (
        <p className="rounded-lg border border-red-500/30 p-3 text-red-300">
          {error}
        </p>
      )}

      <nav className="flex flex-wrap gap-2">
        {([
          ["news", "League News"],
          ["rumors", "Active Rumors"],
          ["history", "Rumor History"],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            onClick={() => {
              setTab(value);
              setCategory("all");
              setRumorStatus("all");
            }}
            className={
              "gm-media-tab " +
              (tab === value ? "is-active" : "")
            }
          >
            {label}
          </button>
        ))}
      </nav>

      <section className="gm-panel gm-news-filters flex flex-wrap items-center gap-3 p-4">
        <input
          aria-label="Search league news"
          placeholder="Search players, teams, news..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className={control + " min-w-48 flex-1"}
        />

        <select
          aria-label="Filter by team"
          value={team}
          onChange={e => setTeam(e.target.value)}
          className={control}
        >
          <option value="all">All Teams</option>
          {universe.teams.map(row => (
            <option key={row.id} value={row.id}>
              {row.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by season"
          value={season}
          onChange={e => setSeason(e.target.value)}
          className={control}
        >
          <option value="all">All Seasons</option>
          {seasons.map(value => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={e => setCategory(e.target.value)}
          className={control}
        >
          <option value="all">All Categories</option>
          {GM_LEAGUE_NEWS_CATEGORIES.filter(
            value =>
              tab === "news" ||
              value === "trade-rumor" ||
              value === "free-agency-rumor"
          ).map(value => (
            <option key={value} value={value}>
              {formatLabel(value)}
            </option>
          ))}
        </select>

        {tab === "history" && (
          <select
            aria-label="Filter rumor status"
            value={rumorStatus}
            onChange={e =>
              setRumorStatus(
                e.target.value as
                  "all" | GMLeagueRumorStatus
              )
            }
            className={control}
          >
            <option value="all">All Results</option>
            <option value="confirmed">Confirmed</option>
            <option value="denied">Denied</option>
            <option value="expired">Expired</option>
          </select>
        )}

        {tab === "news" && (
          <>
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={e =>
                  setUnreadOnly(e.target.checked)
                }
              />
              Unread only
            </label>

            <button
              disabled={saving || unread === 0}
              onClick={() => void markRead()}
              className="gm-button"
            >
              Mark All Read
            </button>
          </>
        )}
      </section>

      {tab === "news" ? (
        <section className="space-y-3">
          {articles.length === 0 && (
            <div className="gm-panel p-10 text-center text-slate-400">
              No news articles match your filters.
              News will appear as franchise events occur.
            </div>
          )}

          {articles.slice(0, visibleCount).map(article => (
            <article
              key={article.id}
              className={
                "gm-panel gm-news-article p-5 " +
                (readIds.has(article.id) ? "" : "is-unread ") +
                (article.priority === "breaking" ? "is-breaking" : "")
              }
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={
                  article.priority === "breaking"
                    ? "rounded bg-red-500/20 px-2 py-1 text-red-300"
                    : "rounded bg-slate-700 px-2 py-1 text-slate-300"
                }>
                  {formatLabel(article.priority)}
                </span>

                <span className={
                  article.source === "rumor"
                    ? "text-amber-300"
                    : "text-emerald-300"
                }>
                  {formatLabel(article.source)}
                </span>

                <span className="text-slate-400">
                  {formatLabel(article.category)}
                </span>

                <span className="ml-auto text-slate-400">
                  {article.publishedDate}
                </span>
              </div>

              <h2 className="gm-news-headline mt-3">
                {article.headline}
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {article.summary}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {article.teamIds.map(id => (
                  <span
                    key={id}
                    className="gm-news-team"
                  >
                    <img
                      src={`https://www.mlbstatic.com/team-logos/${id}.svg`}
                      alt=""
                      loading="lazy"
                      onError={event => {
                        event.currentTarget.style.visibility = "hidden";
                      }}
                    />
                    {teamNames.get(id) ?? "Team " + id}
                  </span>
                ))}

                {!readIds.has(article.id) && (
                  <button
                    disabled={saving}
                    onClick={() =>
                      void markRead(article.id)
                    }
                    className="gm-button ml-auto text-xs"
                  >
                    Mark as read
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="space-y-3">
          {rumors.length === 0 && (
            <div className="gm-panel p-10 text-center text-slate-400">
              No rumors match your filters.
            </div>
          )}

          {rumors.slice(0, visibleCount).map(rumor => (
            <article
              key={rumor.id}
              className="gm-panel gm-rumor-card p-5"
            >
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-slate-400">
                  {formatLabel(rumor.category)}
                </span>

                <span className={
                  rumor.status === "confirmed"
                    ? "text-emerald-400"
                    : rumor.status === "denied"
                      ? "text-red-400"
                      : rumor.status === "active"
                        ? "text-amber-300"
                        : "text-slate-400"
                }>
                  {formatLabel(rumor.status)}
                </span>

                <span className="ml-auto text-slate-400">
                  {rumor.createdDate}
                </span>
              </div>

              <div className="gm-rumor-player mt-4">
                <img
                  src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_120,q_auto:best/v1/people/${rumor.playerId}/headshot/67/current`}
                  alt=""
                  loading="lazy"
                  onError={event => {
                    event.currentTarget.style.visibility = "hidden";
                  }}
                />
                <div>
                  <h2 className="gm-news-headline">
                    {playerNames.get(rumor.playerId) ??
                      "Player " + rumor.playerId}
                  </h2>
                  {universe.players.some(
                    player => player.id === rumor.playerId
                  ) && (
                    <Link
                      href={"/play-gm/franchise/" + params.id +
                        "/players/" + rumor.playerId}
                      className="gm-media-link text-xs"
                    >
                      View Player Profile
                    </Link>
                  )}
                </div>
              </div>

              <p className="mt-1 text-sm text-slate-400">
                {rumor.currentTeamId === null
                  ? "Free Agent"
                  : teamNames.get(rumor.currentTeamId) ??
                    "Team " + rumor.currentTeamId}
              </p>

              <p className="mt-4 text-xs uppercase tracking-wide text-slate-400">
                Interested Organizations
              </p>

              <div className="mt-2 flex flex-wrap gap-2">
                {rumor.interestedTeamIds.map(id => (
                  <span
                    key={id}
                    className="gm-news-team"
                  >
                    <img
                      src={`https://www.mlbstatic.com/team-logos/${id}.svg`}
                      alt=""
                      loading="lazy"
                      onError={event => {
                        event.currentTarget.style.visibility = "hidden";
                      }}
                    />
                    {teamNames.get(id) ?? "Team " + id}
                  </span>
                ))}
              </div>

              <div className="mt-5 flex justify-between text-sm">
                <span className="text-slate-400">
                  Reporting Credibility
                </span>
                <span className="font-semibold">
                  {rumor.credibility}/100
                </span>
              </div>

              <div className="gm-rumor-credibility mt-2">
                <div
                  className="gm-rumor-credibility-fill"
                  style={{
                    width:
                      Math.max(
                        0,
                        Math.min(100, rumor.credibility)
                      ) + "%",
                  }}
                />
              </div>

              <p className="mt-2 text-xs text-slate-500">
                Simulated reporting score, not a transaction probability.
              </p>

              <p className="mt-4 text-xs text-slate-400">
                {rumor.resolvedDate
                  ? "Resolved: " + rumor.resolvedDate
                  : "Expires: " + rumor.expirationDate}
              </p>
            </article>
          ))}
        </section>
      )}

      {(tab === "news"
        ? articles.length
        : rumors.length) > visibleCount && (
        <button
          onClick={() =>
            setVisibleCount(value => value + 30)
          }
          className="gm-button w-full"
        >
          Load More
        </button>
      )}
    </main>
  );
}
