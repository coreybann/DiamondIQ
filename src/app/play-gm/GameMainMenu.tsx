import type { ReactNode } from "react";
import Link from "next/link";

import GameEnvironment from "./GameEnvironment";

export default function GameMainMenu({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <GameEnvironment teamId={0} environment="neutral">
      <div className="gm-main-menu">

        <div className="gm-menu-topbar">
          <div className="gm-menu-brand">
            DIAMOND<span>IQ</span>
          </div>

          <Link
            href="/"
            className="gm-button gm-menu-exit"
          >
            Exit Play GM
          </Link>
        </div>

        <section className="gm-menu-hero">
          <div className="gm-eyebrow">
            Baseball Franchise Management
          </div>

          <h1 className="gm-menu-title">
            PLAY <span>GM</span>
          </h1>

          <div className="gm-menu-title-line" />

          <p className="gm-menu-tagline">
            Build your roster. Shape your franchise.
            Create your legacy.
          </p>

          <p className="gm-menu-description">
            Take control of an MLB organization and
            make the decisions that define its future.
          </p>

          <div className="gm-menu-features">
            <div>
              <strong>30</strong>
              <span>MLB Franchises</span>
            </div>

            <div>
              <strong>365</strong>
              <span>Days of Management</span>
            </div>

            <div>
              <strong>Unlimited</strong>
              <span>Seasons</span>
            </div>
          </div>

          <a
            href="#gm-franchise-management"
            className="gm-button gm-button-primary gm-menu-start"
          >
            Manage Your Franchise
            <span aria-hidden="true">→</span>
          </a>
        </section>

        <section
          id="gm-franchise-management"
          className="gm-menu-franchise-section"
        >
          <div className="gm-menu-section-header">
            <div className="gm-eyebrow">
              Front Office
            </div>

            <h2 className="gm-section-heading">
              Franchise Management
            </h2>
          </div>

          {children}
        </section>

        <div className="gm-menu-footer">
          DIAMONDIQ · PLAY GM
        </div>
      </div>
    </GameEnvironment>
  );
}
