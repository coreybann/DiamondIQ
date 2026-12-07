"use client";




import { useEffect, useState } from "react";
import { migrateFranchiseHistoricalStandings } from "@/lib/play-gm/migrateFranchiseHistoricalStandings";
import { migrateFranchiseDFADeadlines } from "@/lib/play-gm/migrateFranchiseDFADeadlines";
import { useParams } from "next/navigation";
import Link from "next/link";
import GameEnvironment from "../../GameEnvironment";
import {
  getGameTeamBranding,
} from "@/lib/play-gm/gameTeamBranding";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  ArrowLeftRight,
  Award,
  BookOpen,
  ClipboardList,
  FileSignature,
  Globe,
  Handshake,
  HeartPulse,
  History,
  Layers,
  ListOrdered,
  Newspaper,
  Scale,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Shield,
} from "lucide-react";
import {
  getFranchise,
  GM_FRANCHISE_UPDATED_EVENT,
  type FranchiseSave,
} from "@/lib/play-gm/franchiseStorage";

import {
  getGMNotifications,
} from "@/lib/play-gm/getGMNotifications";

const headquartersDepartments = [
  { title: "Roster Operations", items: [
    { route: "roster", title: "Roster Management", description: "40-man roster, salaries and player contracts.", icon: Users },
    { route: "lineups", title: "Lineup Management", description: "Batting orders and defensive positions.", icon: ListOrdered },
    { route: "pitching", title: "Pitching Management", description: "Starting rotation and bullpen roles.", icon: Target },
    { route: "health", title: "Player Health", description: "Injuries, fatigue and recovery.", icon: HeartPulse },
    { route: "minor-leagues", title: "Minor League Operations", description: "Affiliates, statistics and player movement.", icon: Layers },
  ] },
  { title: "Transactions & Contracts", items: [
    { route: "trades", title: "Trade Center", description: "Construct trades and negotiate with other GMs.", icon: ArrowLeftRight },
    { route: "free-agency", title: "Free Agency", description: "Explore the market and negotiate contracts.", icon: Handshake },
    { route: "extensions", title: "Contract Extensions", description: "Retain players and manage future commitments.", icon: FileSignature },
    { route: "arbitration", title: "Arbitration", description: "Contract tenders and salary negotiations.", icon: Scale },
  ] },
  { title: "Scouting & Development", items: [
    { route: "draft", title: "Amateur Draft", description: "Scout and draft the next generation.", icon: ClipboardList },
    { route: "international", title: "International Free Agency", description: "Discover and sign international prospects.", icon: Globe },
    { route: "development", title: "Player Development", description: "Monitor progression and prospect potential.", icon: TrendingUp },
    { route: "rule-five", title: "Rule 5 Draft", description: "Protect prospects and evaluate exposed players.", icon: ShieldCheck },
  ] },
  { title: "League & Competition", items: [
    { route: "season", title: "Season Center", description: "Schedules, standings and player statistics.", icon: CalendarDays },
    { route: "spring-training", title: "Spring Training", description: "Camp invitations and Opening Day preparation.", icon: Sun },
    { route: "postseason", title: "Postseason", description: "Playoff brackets and championship races.", icon: Trophy },
    { route: "news", title: "League News", description: "Transactions, breaking news and rumors.", icon: Newspaper },
    { route: "awards", title: "Awards Center", description: "League honors and All-Star selections.", icon: Award },
  ] },
  { title: "Franchise Administration", items: [
    { route: "history", title: "Franchise History", description: "Past seasons, championships and archived rosters.", icon: History },
    { route: "career", title: "Player Career History", description: "Career statistics, contracts and milestones.", icon: BookOpen },
    { route: "management", title: "Management Settings", description: "Manual and automatic GM responsibilities.", icon: Settings },
  ] },
];

export default function FranchiseDashboardPage() {
  const params = useParams<{ id: string }>();
  const [franchise, setFranchise] = useState<FranchiseSave | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");


  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setFranchise(null);

    getFranchise(params.id)
      .then(async (save) => {
        if (!save?.universe) {
          return save;
        }

        const migration =
          await migrateFranchiseHistoricalStandings(save.id);

        const dfaMigration =
          await migrateFranchiseDFADeadlines(
            migration.franchise.id
          );

        return dfaMigration.franchise;
      })
      .then((save) => {
        if (!active) return;

        if (save) {
          setFranchise(save);
        } else {
          setError("Franchise save not found.");
        }
      })
      .catch((err: unknown) => {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load franchise."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params.id]);


  useEffect(() => {
    let active = true;
    let requestVersion = 0;

    function handleUpdate(event: Event) {
      const detail = (
        event as CustomEvent<{
          franchiseId: string;
        }>
      ).detail;

      if (detail?.franchiseId !== params.id) return;

      const version = ++requestVersion;

      void getFranchise(params.id)
        .then(saved => {
          if (
            active &&
            version === requestVersion &&
            saved
          ) {
            setFranchise(previous =>
              previous?.id === saved.id &&
              (previous.revision ?? 0) >
                (saved.revision ?? 0)
                ? previous
                : saved
            );
          }
        })
        .catch(() => {
          // Preserve the last successfully loaded save.
        });
    }

    window.addEventListener(
      GM_FRANCHISE_UPDATED_EVENT,
      handleUpdate
    );

    return () => {
      active = false;

      window.removeEventListener(
        GM_FRANCHISE_UPDATED_EVENT,
        handleUpdate
      );
    };
  }, [params.id]);

  const gmNotifications = franchise?.universe
    ? getGMNotifications(
        franchise.universe,
        franchise.teamId,
        franchise.phase
      )
    : [];

  const criticalNotifications = gmNotifications.filter(
    notification => notification.severity === "critical"
  ).length;

  const warningNotifications = gmNotifications.filter(
    notification => notification.severity === "warning"
  ).length;

  const informationalNotifications = gmNotifications.filter(
    notification => notification.severity === "info"
  ).length;

  const branding = franchise
    ? getGameTeamBranding(franchise.teamId)
    : null;

  const organization = franchise?.universe?.teams.find(
    team => team.id === franchise.teamId
  );

  const organizationPlayers =
    franchise?.universe?.players.filter(
      player => player.organizationId === franchise.teamId
    ) ?? [];

  const fortyManCount = organizationPlayers.filter(
    player => player.onFortyMan
  ).length;

  const activeCount = organizationPlayers.filter(
    player => player.onActiveRoster
  ).length;

  const payroll = organization?.payrollMillions;
  const targetBudget =
    organization?.ownershipBudget?.targetPayrollMillions
    ?? organization?.payrollBudgetMillions;

  function money(value: number | undefined) {
    return typeof value === "number" &&
      Number.isFinite(value)
      ? "$" + value.toFixed(2) + "M"
      : "Unavailable";
  }

  return (
    <GameEnvironment
      teamId={franchise?.teamId ?? 0}
      environment="office"
    >
      <main className="gm-content gm-hq-screen">

        <div className="gm-save-topbar">
          <Link
            href="/play-gm/continue"
            className="gm-button"
          >
            <ArrowLeft size={16} />
            Your Franchises
          </Link>

          <span className="gm-eyebrow">
            DiamondIQ / Executive Headquarters
          </span>
        </div>

        {loading && (
          <div className="gm-panel gm-save-empty" role="status">
            Loading franchise headquarters...
          </div>
        )}

        {!loading && error && (
          <div className="gm-panel gm-save-error" role="alert">
            {error}
          </div>
        )}

        {!loading && franchise && (
          <>
            <section className="gm-hq-hero">
              <div className="gm-hq-identity">
                <div className="gm-hq-logo">
                  <span aria-hidden="true">
                    {franchise.teamAbbreviation}
                  </span>

                  <img
                    src={
                      branding?.logoUrl ??
                      `https://www.mlbstatic.com/team-logos/${franchise.teamId}.svg`
                    }
                    alt={`${franchise.teamName} logo`}
                    onError={event => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                </div>

                <div>
                  <p className="gm-eyebrow">
                    General Manager
                  </p>

                  <h1 className="gm-heading">
                    {franchise.teamName}
                  </h1>

                  <p className="gm-hq-franchise-name">
                    {franchise.name}
                  </p>

                  {branding && (
                    <p className="gm-hq-stadium">
                      {branding.stadium}
                    </p>
                  )}
                </div>
              </div>

              <div className="gm-hq-season">
                <span className="gm-stat-label">
                  Current Season
                </span>

                <strong>{franchise.currentSeason}</strong>

                <span className="gm-hq-phase">
                  {franchise.phase.replaceAll("-", " ")}
                </span>

                <span className="gm-hq-date">
                  <CalendarDays size={15} />
                  {franchise.currentDate}
                </span>
              </div>
            </section>

            <section
              className="gm-hq-metrics"
              aria-label="Organization overview"
            >
              {[
                {
                  label: "Team Payroll",
                  value: money(payroll),
                  detail: organization
                    ? organization.payrollKnown
                      ? "Recorded payroll"
                      : "Partial payroll"
                    : "Unavailable",
                },
                {
                  label: "Target Budget",
                  value: money(targetBudget),
                  detail: "Ownership payroll target",
                },
                {
                  label: "40-Man Roster",
                  value: franchise.universe
                    ? fortyManCount + "/40"
                    : "Unavailable",
                  detail: "Major league roster capacity",
                },
                {
                  label: "Active Roster",
                  value: franchise.universe
                    ? String(activeCount)
                    : "Unavailable",
                  detail: "Active MLB players",
                },
                {
                  label: "Organization",
                  value: franchise.universe
                    ? String(organizationPlayers.length)
                    : "Unavailable",
                  detail: "Players under team control",
                },
                {
                  label: "GM Alerts",
                  value: franchise.universe
                    ? String(gmNotifications.length)
                    : "Unavailable",
                  detail: criticalNotifications + " critical alerts",
                },
              ].map(metric => (
                <div
                  key={metric.label}
                  className="gm-panel gm-hq-metric"
                >
                  <span className="gm-stat-label">
                    {metric.label}
                  </span>

                  <strong className="gm-stat-value">
                    {metric.value}
                  </strong>

                  <span className="gm-hq-metric-detail">
                    {metric.detail}
                  </span>
                </div>
              ))}
            </section>

            

            <div className="gm-hq-workspace">

              <section className="gm-hq-departments">
                <div className="gm-hq-section-header">
                  <p className="gm-eyebrow">
                    Executive Headquarters
                  </p>

                  <h2 className="gm-section-heading">
                    Front Office Operations
                  </h2>

                  <p className="gm-muted">
                    Manage every department of your organization.
                  </p>
                </div>

                {headquartersDepartments.map(department => (
                  <section
                    key={department.title}
                    className="gm-hq-department"
                  >
                    <h3 className="gm-hq-department-title">
                      {department.title}
                    </h3>

                    <div className="gm-hq-department-grid">
                      {department.items.map(item => {
                        const Icon = item.icon;

                        return (
                          <Link
                            key={item.route}
                            href={
                              "/play-gm/franchise/" +
                              params.id + "/" +
                              item.route
                            }
                            className="gm-tile gm-hq-tile"
                          >
                            <div className="gm-hq-tile-icon">
                              <Icon size={23} />
                            </div>

                            <h4>{item.title}</h4>

                            <p>{item.description}</p>

                            <span className="gm-hq-tile-arrow">
                              Open Department →
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </section>

              <aside className="gm-hq-sidebar">
                <section className="gm-panel gm-hq-notifications">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="gm-eyebrow">
                    General Manager Overview
                  </p>

                  <h2 className="gm-section-heading">
                    GM Notifications
                  </h2>

                  <p className="mt-2 text-sm text-slate-400">
                    Review roster concerns, pending transactions,
                    and management assignments.
                  </p>
                </div>

                <span className="gm-hq-alert-count">
                  {gmNotifications.length} Active Alerts
                </span>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {[
                  {
                    label: "Critical",
                    count: criticalNotifications,
                    color: "text-red-400",
                  },
                  {
                    label: "Warnings",
                    count: warningNotifications,
                    color: "text-amber-400",
                  },
                  {
                    label: "Informational",
                    count: informationalNotifications,
                    color: "text-blue-400",
                  },
                ].map(item => (
                  <div
                    key={item.label}
                    className="gm-hq-alert-stat"
                  >
                    <p className="text-xs uppercase tracking-wide text-slate-400">
                      {item.label}
                    </p>

                    <p className={"mt-2 text-2xl font-bold " + item.color}>
                      {item.count}
                    </p>
                  </div>
                ))}
              </div>

              {gmNotifications.length === 0 ? (
                <div className="mt-5 rounded-xl border border-green-500/20 bg-green-500/10 p-4">
                  <p className="font-semibold text-green-400">
                    No active GM notifications
                  </p>

                  <p className="mt-1 text-sm text-slate-400">
                    No issues detected by the current notification system.
                  </p>
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {gmNotifications.map(notification => (
                    <div
                      key={notification.id}
                      className={
                        "flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 " +
                        (
                          notification.severity === "critical"
                            ? "border-red-500/30 bg-red-500/5"
                            : notification.severity === "warning"
                              ? "border-amber-500/30 bg-amber-500/5"
                              : "border-blue-500/20 bg-blue-500/5"
                        )
                      }
                    >
                      <div className="flex-1">
                        <p className={
                          "text-xs font-bold uppercase tracking-wider " +
                          (
                            notification.severity === "critical"
                              ? "text-red-400"
                              : notification.severity === "warning"
                                ? "text-amber-400"
                                : "text-blue-400"
                          )
                        }>
                          {notification.severity} · {notification.category}
                        </p>

                        <h3 className="mt-2 font-semibold text-white">
                          {notification.title}
                        </h3>

                        <p className="mt-1 text-sm text-slate-400">
                          {notification.description}
                        </p>
                      </div>

                      <Link
                          href={
                            "/play-gm/franchise/" +
                            params.id + "/" +
                            notification.route
                          }
                          className="gm-button"
                        >
                          Review
                        </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>
              </aside>

            </div>
          </>
        )}
      </main>
    </GameEnvironment>
  );
}
