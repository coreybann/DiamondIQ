import assert from "node:assert/strict";
import {
  rankPlayerContractOffers,
  type PlayerContractRankingInput,
} from "../../src/lib/play-gm/rankPlayerContractOffers";

const base: PlayerContractRankingInput = {
  offerId: "offer-a",
  teamId: 147,
  years: 4,
  annualSalaryMillions: 20,
  playingTimeScore: 50,
  competitivenessScore: 50,
  familiarityScore: 50,
};

const rank = (
  offers: readonly PlayerContractRankingInput[]
) => rankPlayerContractOffers(100, 29, 4, 20, offers);

const higherSalary = rank([
  base,
  {
    ...base,
    offerId: "offer-b",
    teamId: 111,
    annualSalaryMillions: 22,
  },
]);

assert.equal(higherSalary[0].offerId, "offer-b");

console.log("Higher salary rewarded: PASS");

const longerContract = rank([
  base,
  {
    ...base,
    offerId: "offer-b",
    teamId: 111,
    years: 5,
  },
]);

assert.equal(longerContract[0].offerId, "offer-b");

console.log("Greater contract security rewarded: PASS");

const contextual = rank([
  base,
  {
    ...base,
    offerId: "offer-b",
    teamId: 111,
    annualSalaryMillions: 19,
    playingTimeScore: 100,
    competitivenessScore: 100,
    familiarityScore: 90,
  },
]);

assert.equal(contextual[0].offerId, "offer-b");

console.log("Lower salary can win through nonfinancial preferences: PASS");

const playingTime = rank([
  base,
  {
    ...base,
    offerId: "offer-b",
    teamId: 111,
    playingTimeScore: 95,
  },
]);

assert.equal(playingTime[0].offerId, "offer-b");

console.log("Playing-time preference influences ranking: PASS");

const competitiveness = rank([
  base,
  {
    ...base,
    offerId: "offer-b",
    teamId: 111,
    competitivenessScore: 95,
  },
]);

assert.equal(competitiveness[0].offerId, "offer-b");

console.log("Team competitiveness influences ranking: PASS");

const familiarity = rank([
  base,
  {
    ...base,
    offerId: "offer-b",
    teamId: 111,
    familiarityScore: 90,
  },
]);

assert.equal(familiarity[0].offerId, "offer-b");

console.log("Organizational familiarity influences ranking: PASS");

const tiedOffers = [
  {
    ...base,
    offerId: "offer-b",
    teamId: 111,
  },
  base,
];

assert.deepEqual(
  rank(tiedOffers),
  rank([...tiedOffers].reverse())
);

assert.equal(rank(tiedOffers)[0].offerId, "offer-a");

console.log("Tied rankings resolved deterministically: PASS");

assert.deepEqual(
  higherSalary.map((offer) => offer.rank),
  [1, 2]
);

console.log("Sequential rankings assigned: PASS");

assert.deepEqual(rank([]), []);

console.log("Empty offer list handled: PASS");

assert.throws(() => rank([base, base]));

assert.throws(() =>
  rank([{ ...base, teamId: -1 }])
);

assert.throws(() =>
  rank([{ ...base, offerId: "" }])
);

console.log("Invalid and duplicate offers rejected: PASS");

const before = structuredClone(tiedOffers);

rank(tiedOffers);

assert.deepEqual(tiedOffers, before);

console.log("Original contract offers unchanged: PASS");

console.log("\nPLAYER CONTRACT RANKING TESTS: PASS");
