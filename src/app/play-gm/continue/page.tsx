"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";

import GameEnvironment from "../GameEnvironment";

import {
  getGameTeamBranding,
  getGameTeamCSSVariables,
} from "@/lib/play-gm/gameTeamBranding";
import {
  ArrowLeft,
  CalendarDays,
  FolderOpen,
  Shield,
} from "lucide-react";
import {
  getAllFranchises,
  type FranchiseSave,
} from "@/lib/play-gm/franchiseStorage";

export default function ContinueFranchisePage() {
  const [franchises, setFranchises] = useState<FranchiseSave[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    getAllFranchises()
      .then((saves) => {
        if (active) setFranchises(saves);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load saved franchises."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <GameEnvironment teamId={0} environment="neutral">
      <main className="gm-content gm-save-screen">

        <div className="gm-save-topbar">
          <Link href="/play-gm" className="gm-button">
            <ArrowLeft size={16} />
            Main Menu
          </Link>

          <span className="gm-eyebrow">
            DiamondIQ / Play GM
          </span>
        </div>

        <div className="gm-save-heading">
          <div className="gm-eyebrow">
            Franchise Management
          </div>

          <h1 className="gm-heading">
            Load Franchise
          </h1>

          <p className="gm-muted">
            Select a saved franchise to resume your GM career.
          </p>

          {!loading && !error && (
            <div className="gm-save-count">
              {franchises.length} Saved
              {franchises.length === 1
                ? " Franchise"
                : " Franchises"}
            </div>
          )}
        </div>

        {loading && (
          <div className="gm-panel gm-save-empty" role="status">
            Loading saved franchises...
          </div>
        )}

        {error && (
          <div className="gm-panel gm-save-error" role="alert">
            {error}
          </div>
        )}

        {!loading && !error && franchises.length === 0 && (
          <div className="gm-panel gm-save-empty">
            <FolderOpen size={42} />

            <h2 className="gm-section-heading">
              No Saved Franchises
            </h2>

            <p className="gm-muted">
              Create your first franchise to begin your GM career.
            </p>

            <Link
              href="/play-gm/new"
              className="gm-button gm-button-primary"
            >
              Create New Franchise
            </Link>
          </div>
        )}

        {!loading && !error && franchises.length > 0 && (
          <div className="gm-save-grid">
            {[...franchises]
              .sort((a, b) =>
                b.updatedAt.localeCompare(a.updatedAt)
              )
              .map((franchise, index) => {
                const branding =
                  getGameTeamBranding(franchise.teamId);

                const variables =
                  getGameTeamCSSVariables(
                    franchise.teamId
                  ) as CSSProperties;

                return (
                  <article
                    key={franchise.id}
                    className="gm-save-card"
                    style={variables}
                  >
                    <div className="gm-team-stripe" />

                    <div className="gm-save-card-content">

                      <div className="gm-save-card-top">
                        <span className="gm-eyebrow">
                          Save {String(index + 1).padStart(2, "0")}
                        </span>

                        {index === 0 && (
                          <span className="gm-save-recent">
                            Most Recent
                          </span>
                        )}
                      </div>

                      <div className="gm-save-identity">
                        <div className="gm-save-logo">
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
                          <h2>{franchise.teamName}</h2>

                          <p className="gm-save-name">
                            {franchise.name}
                          </p>

                          {branding && (
                            <p className="gm-save-stadium">
                              {branding.stadium}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="gm-save-details">
                        <div>
                          <span className="gm-stat-label">
                            <Shield size={13} />
                            Season
                          </span>

                          <strong>
                            {franchise.currentSeason}
                          </strong>
                        </div>

                        <div>
                          <span className="gm-stat-label">
                            <CalendarDays size={13} />
                            Game Date
                          </span>

                          <strong>
                            {franchise.currentDate}
                          </strong>
                        </div>

                        <div>
                          <span className="gm-stat-label">
                            Current Phase
                          </span>

                          <strong className="gm-save-phase">
                            {franchise.phase.replaceAll("-", " ")}
                          </strong>
                        </div>
                      </div>

                      <div className="gm-save-timestamp">
                        Last saved:{" "}
                        {new Date(
                          franchise.updatedAt
                        ).toLocaleString()}
                      </div>

                      <Link
                        href={`/play-gm/franchise/${franchise.id}`}
                        className="gm-button gm-button-primary gm-save-resume"
                      >
                        Resume Franchise
                        <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </article>
                );
              })}
          </div>
        )}

        {!loading && !error && franchises.length > 0 && (
          <Link
            href="/play-gm/new"
            className="gm-button gm-save-new"
          >
            + Create Another Franchise
          </Link>
        )}
      </main>
    </GameEnvironment>
  );
}
