import { initializeMinorLeagueOptions } from "./initializeMinorLeagueOptions";
import { initializeHistoricalStandings } from "./initializeHistoricalStandings";
import { initializeTeamBudgets } from "./initializeTeamBudgets";
import { createUniverse } from "./createUniverse";
import { loadFranchiseCalendar } from "./loadFranchiseCalendar";
import type { FranchiseCalendar } from "./getFranchiseCalendar";
import { applySalaries } from "./applySalaries";
import { loadMLBTeams } from "./loadMLBTeams";
import { loadMLBRoster } from "./loadMLBRoster";
import { loadMinorLeagueAffiliates } from "./loadMinorLeagueAffiliates";
import { loadMinorLeaguePlayers } from "./loadMinorLeaguePlayers";
import { loadFreeAgentCandidates } from "./loadFreeAgentCandidates";
import { loadFreeAgentPlayers } from "./loadFreeAgentPlayers";
import { enrichFreeAgentPlayers } from "./enrichFreeAgentPlayers";
import type { GMUniverse } from "./universeTypes";
import verifiedOptionData from "../../../public/data/play-gm-verified-option-decisions-2027.json";

const START_DATE = "2026-11-14";
const START_SEASON = 2027;

export async function loadStartingUniverse(
  startDate = START_DATE
): Promise<{ universe: GMUniverse; phase: FranchiseCalendar["phase"] }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    throw new Error("Invalid franchise starting date format.");
  }

  const parsedDate = new Date(`${startDate}T00:00:00.000Z`);

  if (
    !Number.isFinite(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== startDate
  ) {
    throw new Error("Invalid franchise starting date.");
  }

  const calendar = await loadFranchiseCalendar(startDate);
  const startingSeason = calendar.season;

  // Never initialize a franchise using another season's free-agent data.
  if (startingSeason !== 2027) {
    throw new Error(
      `Verified free-agent data is unavailable for ${startingSeason}.`
    );
  }

  const teams = await loadMLBTeams();

  const rosters = await Promise.all(
    teams.map(async (team) => ({
      teamId: team.id,
      players: await loadMLBRoster(team.id, startDate),
    }))
  );

  const players = rosters.flatMap((roster) => roster.players);

  const playerIds = new Set(players.map((player) => player.id));

  if (playerIds.size !== players.length) {
    throw new Error(
      "Duplicate players detected across MLB organizations."
    );
  }

  const teamsWithRosters = teams.map((team) => {
    const roster = rosters.find(
      (entry) => entry.teamId === team.id
    );

    if (!roster || roster.players.length === 0) {
      throw new Error(
        `Missing starting roster for ${team.name}.`
      );
    }

    if (roster.players.length > 40) {
      console.warn(
        `Starting roster for ${team.name} contains ${roster.players.length} players. Preserving MLB roster data.`
      );
    }

    return {
      ...team,
      playerIds: roster.players.map((player) => player.id),
    };
  });

  const affiliateSeason =
    calendar.phase === "offseason" && startingSeason > Number(startDate.slice(0, 4))
      ? startingSeason - 1
      : startingSeason;

  const affiliates = await loadMinorLeagueAffiliates(
    teams.map((team) => team.id),
    affiliateSeason
  );

  const minorLeaguePlayers = await loadMinorLeaguePlayers(
    affiliates,
    players,
    startDate
  );

  const organizationalPlayers = [
    ...players,
    ...minorLeaguePlayers,
  ];

  const teamsWithAllPlayers = teamsWithRosters.map((team) => ({
    ...team,
    playerIds: [
      ...team.playerIds,
      ...minorLeaguePlayers
        .filter((player) => player.organizationId === team.id)
        .map((player) => player.id),
    ],
  }));

  const { candidates, unmatched } = loadFreeAgentCandidates(
    startingSeason,
    startDate
  );

  if (unmatched.length > 0) {
    throw new Error(
      `Unmatched MLBPA free agents: ${unmatched.join(", ")}`
    );
  }

  const freeAgentPlayers = loadFreeAgentPlayers(
    candidates,
    organizationalPlayers
  );

  const enrichedFreeAgents = await enrichFreeAgentPlayers(
    freeAgentPlayers,
    startDate
  );

  const universe = createUniverse({
    teams: teamsWithAllPlayers,
    players: [...organizationalPlayers, ...enrichedFreeAgents],
    currentDate: startDate,
    season: startingSeason,
  });

  // Establish starting free-agent eligibility using
  // documented MLBPA status and the initialized roster.
  // Option-decision candidates remain unresolved until
  // their individual eligibility is verified.
  universe.freeAgentCandidates = candidates.map((candidate) => {
    const rostered = universe.teams.some((team) =>
      team.playerIds.includes(candidate.playerId)
    );

    const hasMLBPAEvidence = candidate.evidence.some(
      (evidence) => evidence.type === "mlbpa-free-agent"
    );

    // Preserve verified signing reports before checking roster status.
    if (candidate.availability === "reported-signed") {
      return candidate;
    }

    if (rostered) {
      return {
        ...candidate,
        availability: "under-contract" as const,
      };
    }

    const verifiedDecision = verifiedOptionData.decisions.find(
      (decision) =>
        decision.playerId === candidate.playerId &&
        decision.decisionDate <= startDate
    );

    if (verifiedDecision) {
      return {
        ...candidate,
        availability: "available" as const,
        evidence: [
          ...candidate.evidence,
          {
            type: "verified-option-decision" as const,
            date: verifiedDecision.decisionDate,
            source: verifiedDecision.source,
            description:
              `${verifiedDecision.name}: ${verifiedDecision.decision}`,
          },
        ],
      };
    }

    if (hasMLBPAEvidence) {
      return {
        ...candidate,
        availability: "available" as const,
      };
    }

    return {
      ...candidate,
      availability: "unresolved" as const,
    };
  });

  return {
    universe: initializeMinorLeagueOptions(
      await initializeHistoricalStandings(
        initializeTeamBudgets(applySalaries(universe)),
        START_SEASON
      )
    ),
    phase: calendar.phase,
  };
}
