import {
  loadPlayerMLBAppearanceDates,
} from "../../src/lib/play-gm/loadPlayerMLBAppearanceDates";
import {
  loadTeamOpeningDate,
} from "../../src/lib/play-gm/loadTeamOpeningDate";
import {
  loadOpeningRosterEligibility,
} from "../../src/lib/play-gm/loadOpeningRosterEligibility";
import {
  classifyServiceTimeTransaction,
} from "../../src/lib/play-gm/classifyServiceTimeTransaction";
import assert from "node:assert/strict";
import {
  loadPlayerServiceTransactions,
} from "../../src/lib/play-gm/loadPlayerServiceTransactions";
import {
  reconstructPlayerServiceTime,
  type GMServiceSeasonCalendar,
} from "../../src/lib/play-gm/reconstructPlayerServiceTime";
import {
  getMLBSeasonCalendar,
} from "../../src/lib/mlbSeasonCalendar";

async function main() {
  const referenceDate = "2026-11-14";

  const players = [
    { id: 592450, name: "Aaron Judge" },
    { id: 605141, name: "Mookie Betts" },
    { id: 683011, name: "Anthony Volpe" },
  ];

  console.log("Loading shared MLB season calendars...");

  const calendars: GMServiceSeasonCalendar[] = [];

  for (let season = 2014; season <= 2026; season++) {
    const calendar = await getMLBSeasonCalendar(season);

    calendars.push({
      season,
      firstDate: calendar.firstDate,
      lastDate: calendar.lastDate,
    });
  }

  assert.equal(calendars.length, 13);

  console.log("Historical season calendars loaded: PASS");

  const summary = [];

  for (const player of players) {
    const transactions =
      await loadPlayerServiceTransactions(
        player.id,
        referenceDate
      );

    assert.ok(transactions.length > 0);

    assert.ok(
      transactions.every(
        transaction => transaction.date <= referenceDate
      )
    );

    const playerCalendars: GMServiceSeasonCalendar[] = [];

    const firstMLBSeason =
      player.id === 592450 ? 2016 :
      player.id === 605141 ? 2014 : 2023;

    for (const calendar of calendars) {
      if (calendar.season < firstMLBSeason) {
        playerCalendars.push(calendar);
        continue;
      }

      const teamId =
        player.id === 605141
          ? calendar.season < 2020 ? 111 : 119
          : 147;

      const teamOpeningDate = await loadTeamOpeningDate(
        teamId,
        calendar.season
      );

      const eligible = await loadOpeningRosterEligibility(
        teamId,
        teamOpeningDate
      );

      let confirmed = eligible.has(player.id);
      let evidence = confirmed
        ? "Opening roster confirmed"
        : "Opening roster unconfirmed";

      if (!confirmed && calendar.season > firstMLBSeason) {
        const nextDay = new Date(
          Date.parse(teamOpeningDate) + 86400000
        ).toISOString().slice(0, 10);

        const rosterMovement = transactions.some(
          transaction =>
            transaction.date >= teamOpeningDate &&
            transaction.date <= nextDay &&
            ["SE", "CU", "OPT", "OUT", "TR", "DFA"].includes(
              transaction.typeCode
            )
        );

        if (!rosterMovement && nextDay <= referenceDate) {
          const fallback = await loadOpeningRosterEligibility(
            teamId,
            nextDay
          );

          if (fallback.has(player.id)) {
            confirmed = true;
            evidence = `Approximate opening eligibility (${nextDay} snapshot)`;
          }
        }
      }

      if (!confirmed) {
        const appearances =
          await loadPlayerMLBAppearanceDates(
            player.id,
            calendar.season
          );

        if (
          teamOpeningDate <= referenceDate &&
          appearances.includes(teamOpeningDate)
        ) {
          confirmed = true;
          evidence = "Opening-day MLB appearance confirmed";
        }
      }

      console.log(
        `${player.name} ${calendar.season}:`,
        teamOpeningDate,
        evidence
      );

      playerCalendars.push({
        ...calendar,
        openingRosterEligible: confirmed
          ? true
          : undefined,
      });
    }

    const result = reconstructPlayerServiceTime(
      transactions,
      playerCalendars,
      referenceDate
    );

    if (player.id === 592450) {
      for (let season = 2023; season <= 2026; season++) {
        assert.equal(
          result.annualService.find(
            entry => entry.season === season
          )?.estimatedServiceDays,
          172
        );
      }

      console.log("Post-signing service restored: PASS");
    }

    assert.equal(result.officialServiceTime, false);

    assert.ok(
      result.annualService.every(
        season =>
          season.estimatedServiceDays === null ||
          (
            season.estimatedServiceDays >= 0 &&
            season.estimatedServiceDays <= 172
          )
      )
    );

    summary.push({
      player: player.name,
      transactions: transactions.length,
      estimatedDays: result.estimatedServiceDays,
      years: Math.floor(result.estimatedServiceDays / 172),
      days: result.estimatedServiceDays % 172,
      reviewFlags: result.reviewReasons.length,
    });

    console.log(`\n${player.name}: PASS`);

    console.log(
      "Annual estimates:",
      result.annualService
        .filter(season => season.rosterDays > 0)
        .map(season =>
          `${season.season}: ${season.estimatedServiceDays ?? "unresolved"}`
        )
        .join(" | ")
    );

    const flagged = transactions.filter(
      transaction =>
        classifyServiceTimeTransaction(transaction).requiresReview
    );

    console.log("Remaining transaction review flags:");

    for (const transaction of flagged) {
      console.log(
        transaction.date,
        transaction.typeCode,
        transaction.description
      );
    }
  }

  console.log("\nSERVICE TIME SUMMARY");
  console.table(summary);

  await assert.rejects(
    () => loadPlayerServiceTransactions(
      -1,
      referenceDate
    ),
    /Invalid service-time player ID/
  );

  console.log("Invalid player ID rejected: PASS");

  await assert.rejects(
    () => loadPlayerServiceTransactions(
      592450,
      "2026-02-30"
    ),
    /Invalid service-time reference date/
  );

  console.log("Invalid reference date rejected: PASS");

  console.log("\nLIVE SERVICE TIME TESTS: PASS");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
