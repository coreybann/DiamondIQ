"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  LayoutDashboard,
  Users,
  CalendarDays,
  ArrowLeftRight,
  Search,
  Trophy,
  Settings,
  LogOut,
} from "lucide-react";

import {
  getGameTeamBranding,
} from "@/lib/play-gm/gameTeamBranding";

const groups = [
  {
    title: "Headquarters",
    icon: LayoutDashboard,
    items: [
      { title: "Executive Headquarters", route: "" },
    ],
  },
  {
    title: "Roster",
    icon: Users,
    items: [
      { title: "Roster Management", route: "roster" },
      { title: "Lineup Management", route: "lineups" },
      { title: "Pitching Management", route: "pitching" },
      { title: "Player Health", route: "health" },
      { title: "Minor League Operations", route: "minor-leagues" },
    ],
  },
  {
    title: "Schedule",
    icon: CalendarDays,
    items: [
      { title: "Season Center", route: "season" },
      { title: "Spring Training", route: "spring-training" },
      { title: "Postseason", route: "postseason" },
    ],
  },
  {
    title: "Transactions",
    icon: ArrowLeftRight,
    items: [
      { title: "Trade Center", route: "trades" },
      { title: "Free Agency", route: "free-agency" },
      { title: "Contract Extensions", route: "extensions" },
      { title: "Arbitration", route: "arbitration" },
    ],
  },
  {
    title: "Scouting",
    icon: Search,
    items: [
      { title: "Amateur Draft", route: "draft" },
      { title: "International Free Agency", route: "international" },
      { title: "Player Development", route: "development" },
      { title: "Rule 5 Draft", route: "rule-five" },
    ],
  },
  {
    title: "League",
    icon: Trophy,
    items: [
      { title: "League News", route: "news" },
      { title: "Awards Center", route: "awards" },
      { title: "Player Career History", route: "career" },
    ],
  },
  {
    title: "Franchise",
    icon: Settings,
    items: [
      { title: "Franchise History", route: "history" },
      { title: "Management Settings", route: "management" },
    ],
  },
];

export default function GameNavigation({
  franchiseId,
  teamId,
  pathname,
}: {
  franchiseId: string;
  teamId: number;
  pathname: string;
}) {
  const [openGroup, setOpenGroup] =
    useState<string | null>(null);

  const navigationRef = useRef<HTMLElement>(null);

  const branding = getGameTeamBranding(teamId);

  const base = `/play-gm/franchise/${franchiseId}`;

  function href(route: string) {
    return route ? `${base}/${route}` : base;
  }

  function isActive(route: string) {
    const destination = href(route);

    return pathname === destination ||
      (!!route && pathname.startsWith(destination + "/"));
  }

  useEffect(() => {
    setOpenGroup(null);
  }, [pathname]);

  useEffect(() => {
    function handleOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !navigationRef.current?.contains(event.target)
      ) {
        setOpenGroup(null);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenGroup(null);
      }
    }

    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <nav
      ref={navigationRef}
      className="gm-game-navigation"
      aria-label="Franchise navigation"
    >
      <div className="gm-game-navigation-inner">

        <Link
          href={base}
          className="gm-nav-brand"
          onClick={() => setOpenGroup(null)}
        >
          {branding && (
            <img
              key={teamId}
              src={branding.logoUrl}
              alt=""
              onError={event => {
                event.currentTarget.style.display = "none";
              }}
            />
          )}

          <div>
            <strong>PLAY GM</strong>
            <span>
              {branding?.abbreviation ?? "DiamondIQ"}
            </span>
          </div>
        </Link>

        <div className="gm-nav-groups">
          {groups.map(group => {
            const Icon = group.icon;

            const active = group.items.some(
              item => isActive(item.route)
            );

            const expanded = openGroup === group.title;

            const menuId =
              "gm-nav-" + group.title.toLowerCase();

            const className =
              "gm-nav-tab" +
              (active ? " gm-nav-tab-active" : "");

            if (group.items.length === 1) {
              return (
                <Link
                  key={group.title}
                  href={href(group.items[0].route)}
                  className={className}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpenGroup(null)}
                >
                  <Icon size={16} />
                  <span>{group.title}</span>
                </Link>
              );
            }

            return (
              <div
                key={group.title}
                className="gm-nav-group"
              >
                <button
                  type="button"
                  className={className}
                  aria-expanded={expanded}
                  aria-controls={menuId}
                  onClick={() =>
                    setOpenGroup(
                      expanded ? null : group.title
                    )
                  }
                >
                  <Icon size={16} />
                  <span>{group.title}</span>
                  <ChevronDown size={12} />
                </button>

                {expanded && (
                  <div
                    id={menuId}
                    className="gm-nav-dropdown"
                  >
                    <div className="gm-nav-dropdown-title">
                      {group.title}
                    </div>

                    {group.items.map(item => (
                      <Link
                        key={item.route}
                        href={href(item.route)}
                        aria-current={
                          isActive(item.route)
                            ? "page"
                            : undefined
                        }
                        className={
                          "gm-nav-dropdown-link" +
                          (isActive(item.route)
                            ? " gm-nav-dropdown-active"
                            : "")
                        }
                        onClick={() => setOpenGroup(null)}
                      >
                        {item.title}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <Link
          href="/play-gm/continue"
          className="gm-nav-exit"
          aria-label="Return to franchise selection"
          title="Your Franchises"
          onClick={() => setOpenGroup(null)}
        >
          <LogOut size={17} />
          <span>Franchises</span>
        </Link>

      </div>
    </nav>
  );
}
