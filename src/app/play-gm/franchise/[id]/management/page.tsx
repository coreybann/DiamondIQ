"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import * as storage from "@/lib/play-gm/franchiseStorage";

import {
  updateFranchiseUniverse,
} from "@/lib/play-gm/updateFranchiseUniverse";

import {
  GM_MANAGEMENT_RESPONSIBILITIES,
  GM_MANAGEMENT_RESPONSIBILITY_LABELS,
  type GMManagementResponsibility,
  type GMManagementControl,
} from "@/lib/play-gm/managementResponsibilityTypes";

import {
  getManagementResponsibilitySettings,
} from "@/lib/play-gm/managementResponsibilitySettings";

import {
  setManagementResponsibilityControl,
} from "@/lib/play-gm/managementResponsibilityAuthorization";

type FranchiseSave = NonNullable<
  Awaited<ReturnType<typeof storage.getFranchise>>
>;

type ManagementGroup = {
  title: string;
  responsibilities: GMManagementResponsibility[];
};

const groups: ManagementGroup[] = [
  {
    title: "Roster and Field Management",
    responsibilities: [
      "rosterManagement",
      "lineupManagement",
      "pitchingManagement",
    ],
  },
  {
    title: "Scouting and Amateur Acquisition",
    responsibilities: [
      "amateurScouting",
      "amateurDraft",
      "internationalScouting",
      "internationalSignings",
    ],
  },
  {
    title: "Free Agency",
    responsibilities: [
      "freeAgentSignings",
      "minorLeagueSignings",
    ],
  },
  {
    title: "Contracts",
    responsibilities: [
      "contractManagement",
      "contractExtensions",
    ],
  },
];

const descriptions: Record<
  GMManagementResponsibility,
  string
> = {
  rosterManagement:
    "Roster assignments, roster preparation and eligible AI roster moves.",
  lineupManagement:
    "Batting orders and starting position players.",
  pitchingManagement:
    "Starting rotations and pitching staff configurations.",
  amateurScouting:
    "Scouting assignments and amateur prospect evaluations.",
  amateurDraft:
    "Draft selections and drafted player signing negotiations.",
  internationalScouting:
    "International prospect discovery and scouting evaluations.",
  internationalSignings:
    "International amateur signing offers and negotiations.",
  freeAgentSignings:
    "Major league free agent offers, negotiations and signings.",
  minorLeagueSignings:
    "Minor league free agent contract offers and signings.",
  contractManagement:
    "Arbitration tenders and eligible contract option decisions.",
  contractExtensions:
    "Contract extension offers and negotiations.",
};

export default function ManagementSettingsPage() {
  const params = useParams<{ id: string }>();

  const [save, setSave] =
    useState<FranchiseSave | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const franchise = await storage.getFranchise(
          params.id
        );

        if (!franchise?.universe) {
          throw new Error("Franchise universe unavailable.");
        }

        if (!cancelled) {
          setSave(franchise);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load franchise."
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

  async function changeSettings(
    responsibilities: GMManagementResponsibility[],
    control: GMManagementControl
  ) {
    if (!save?.universe || saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await updateFranchiseUniverse(
        save.id,
        universe => {
          let updated = universe;

          for (const responsibility of responsibilities) {
            updated = setManagementResponsibilityControl(
              updated,
              save.teamId,
              responsibility,
              control
            );
          }

          return updated;
        },
        save.revision
      );

      const refreshed = await storage.getFranchise(
        save.id
      );

      if (!refreshed?.universe) {
        throw new Error("Unable to reload franchise.");
      }

      setSave(refreshed);
      setMessage("Management settings saved.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save management settings."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="p-8 text-slate-300">
        Loading management settings...
      </main>
    );
  }

  if (!save?.universe) {
    return (
      <main className="p-8 text-red-400">
        {error || "Franchise unavailable."}
      </main>
    );
  }

  const settings = getManagementResponsibilitySettings(
    save.universe,
    save.teamId
  );

  const automaticCount =
    GM_MANAGEMENT_RESPONSIBILITIES.filter(
      responsibility =>
        settings.assignments[responsibility] === "automatic"
    ).length;

  const manualCount =
    GM_MANAGEMENT_RESPONSIBILITIES.length -
    automaticCount;

  return (
    <main className="gm-content gm-admin-workspace gm-management-workspace">
      <Link
        href={"/play-gm/franchise/" + params.id}
        className="gm-button"
      >
        Back to Franchise Headquarters
      </Link>

      <header className="mt-6">
        <p className="gm-eyebrow">
          {save.teamName}
        </p>

        <h1 className="gm-heading mt-2">
          Management Settings
        </h1>

        <p className="mt-3 text-slate-400">
          Decide which front office responsibilities you
          manage yourself and which are delegated to AI.
        </p>
      </header>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="gm-admin-metric p-5">
          <p className="text-sm text-slate-400">
            Manual Responsibilities
          </p>
          <p className="mt-2 text-3xl font-bold">
            {manualCount}
          </p>
        </div>

        <div className="gm-admin-metric p-5">
          <p className="text-sm text-slate-400">
            Automatic Responsibilities
          </p>
          <p className="mt-2 text-3xl font-bold text-green-400">
            {automaticCount}
          </p>
        </div>
      </section>

      <div className="gm-management-distribution mt-4">
        <div className="flex justify-between gap-4 text-xs">
          <span>Manual control</span>
          <span>AI delegated</span>
        </div>
        <div className="gm-management-meter mt-3">
          <div
            className="gm-management-meter-manual"
            style={{
              width: (manualCount /
                GM_MANAGEMENT_RESPONSIBILITIES.length * 100) + "%"
            }}
          />
          <div
            className="gm-management-meter-automatic"
            style={{
              width: (automaticCount /
                GM_MANAGEMENT_RESPONSIBILITIES.length * 100) + "%"
            }}
          />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          disabled={saving}
          onClick={() =>
            void changeSettings(
              [...GM_MANAGEMENT_RESPONSIBILITIES],
              "manual"
            )
          }
          className="gm-button"
        >
          Set All Manual
        </button>

        <button
          disabled={saving}
          onClick={() =>
            void changeSettings(
              [...GM_MANAGEMENT_RESPONSIBILITIES],
              "automatic"
            )
          }
          className="gm-button gm-management-auto-button"
        >
          Set All Automatic
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-red-400">
          {error}
        </p>
      )}

      <p
        role="status"
        className="mt-4 text-sm text-green-400"
      >
        {saving ? "Saving settings..." : message}
      </p>

      <div className="mt-6 space-y-6">
        {groups.map(group => (
          <section
            key={group.title}
            className="gm-panel gm-management-group p-6"
          >
            <h2 className="gm-section-heading">
              {group.title}
            </h2>

            <div className="mt-4 divide-y divide-slate-700">
              {group.responsibilities.map(
                responsibility => (
                  <div
                    key={responsibility}
                    className="gm-management-row"
                  >
                    <div className="max-w-xl">
                      <h3 className="font-semibold">
                        {GM_MANAGEMENT_RESPONSIBILITY_LABELS[
                          responsibility
                        ]}
                      </h3>

                      <p className="mt-1 text-sm text-slate-400">
                        {descriptions[responsibility]}
                      </p>
                    </div>

                    <select
                      aria-label={
                        GM_MANAGEMENT_RESPONSIBILITY_LABELS[
                          responsibility
                        ]
                      }
                      value={
                        settings.assignments[responsibility]
                      }
                      disabled={saving}
                      onChange={event =>
                        void changeSettings(
                          [responsibility],
                          event.target.value as GMManagementControl
                        )
                      }
                      className={
                        "gm-admin-control gm-management-select " +
                        (settings.assignments[responsibility] === "automatic"
                          ? "is-automatic"
                          : "is-manual")
                      }
                    >
                      <option value="manual">
                        Manual
                      </option>

                      <option value="automatic">
                        Automatic
                      </option>
                    </select>
                  </div>
                )
              )}
            </div>
          </section>
        ))}
      </div>

      <section className="gm-panel gm-management-rules mt-6 p-6">
        <h2 className="font-bold">
          Management Rules
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Trades remain under your manual control.
          Automatic decisions follow existing roster,
          financial and calendar restrictions.
          Free agent signings that require a DFA also
          require automatic roster management.
          You can reclaim delegated responsibilities
          at any time.
        </p>
      </section>
    </main>
  );
}
