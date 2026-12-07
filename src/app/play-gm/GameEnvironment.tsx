"use client";

import {
  type ReactNode,
} from "react";

import {
  getGameTeamBranding,
} from "@/lib/play-gm/gameTeamBranding";

export type GMEnvironmentType =
  | "office"
  | "stadium"
  | "neutral";

export function getGameEnvironmentPath(
  teamId: number,
  environment: GMEnvironmentType
): string {
  const branding = getGameTeamBranding(teamId);

  if (!branding || environment === "neutral") {
    return "/play-gm/environments/neutral-office.webp";
  }

  return (
    "/play-gm/environments/" +
    branding.abbreviation.toLowerCase() +
    "-" + environment + ".webp"
  );
}

export default function GameEnvironment({
  teamId,
  environment = "office",
  children,
}: {
  teamId: number;
  environment?: GMEnvironmentType;
  children: ReactNode;
}) {
  const branding = getGameTeamBranding(teamId);

  return (
    <section
      className={
        "gm-environment gm-environment-" +
        environment
      }
      data-environment={environment}
    >
      <div
        className="gm-environment-background"
        aria-hidden="true"
      >
        <div className="gm-environment-lighting" />
        <div className="gm-environment-shading" />
        <div className="gm-environment-vignette" />

        {branding && (
          <img
            src={branding.logoUrl}
            alt=""
            className="gm-environment-watermark"
            onError={event => {
              event.currentTarget.style.display = "none";
            }}
          />
        )}
      </div>

      <div className="gm-environment-content">
        {children}
      </div>
    </section>
  );
}
