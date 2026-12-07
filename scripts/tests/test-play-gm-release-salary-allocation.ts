import assert from "node:assert/strict";
import { calculateReleaseWaiverSalaryAllocation } from "../../src/lib/play-gm/calculateReleaseWaiverSalaryAllocation";

const allocate = calculateReleaseWaiverSalaryAllocation;

function test(name: string, run: () => void) {
  run();
  console.log(`${name}: PASS`);
}

test("Known remaining salary produces valid allocation", () => {
  const result = allocate(10);

  assert.equal(result.valid, true);
  assert.equal(result.reason, null);
});

test("Remaining contractual salary preserved", () => {
  assert.equal(allocate(10).remainingSalaryMillions, 10);
});

test("Acquiring organization receives remaining obligation", () => {
  assert.equal(
    allocate(10).acquiringRemainingSalaryMillions,
    10
  );
});

test("Originating remaining obligation correctly allocated", () => {
  assert.equal(
    allocate(10).originatingRemainingSalaryMillions,
    0
  );
});

test("Fractional salary obligation preserved", () => {
  assert.equal(
    allocate(2.375).acquiringRemainingSalaryMillions,
    2.375
  );
});

test("Large contractual obligation supported", () => {
  assert.equal(
    allocate(250).acquiringRemainingSalaryMillions,
    250
  );
});

test("Small contractual obligation supported", () => {
  assert.equal(
    allocate(0.000001).acquiringRemainingSalaryMillions,
    0.000001
  );
});

test("Zero remaining salary correctly supported", () => {
  const result = allocate(0);

  assert.equal(result.valid, true);
  assert.equal(result.remainingSalaryMillions, 0);
  assert.equal(result.originatingRemainingSalaryMillions, 0);
  assert.equal(result.acquiringRemainingSalaryMillions, 0);
});

test("Waiver fee correctly represented in millions", () => {
  assert.equal(
    allocate(10).waiverFeeMillions,
    0.000001
  );
});

test("Waiver fee converts to one dollar", () => {
  assert.equal(
    allocate(10).waiverFeeMillions! * 1_000_000,
    1
  );
});

test("Waiver fee independent of remaining salary", () => {
  assert.equal(
    allocate(0).waiverFeeMillions,
    allocate(250).waiverFeeMillions
  );
});

test("Waiver fee excluded from salary obligation", () => {
  const result = allocate(10);

  assert.equal(
    result.acquiringRemainingSalaryMillions,
    result.remainingSalaryMillions
  );
});

test("Total contractual obligation conserved", () => {
  for (const amount of [0, 0.75, 2.375, 10, 250]) {
    const result = allocate(amount);

    assert.equal(
      result.originatingRemainingSalaryMillions! +
        result.acquiringRemainingSalaryMillions!,
      amount
    );
  }
});

test("Unknown remaining salary prevents allocation", () => {
  const result = allocate(null);

  assert.equal(result.valid, false);
  assert.match(result.reason!, /unknown/);
});

test("Unknown obligation is not converted to zero", () => {
  const result = allocate(null);

  assert.equal(result.remainingSalaryMillions, null);
  assert.equal(result.originatingRemainingSalaryMillions, null);
  assert.equal(result.acquiringRemainingSalaryMillions, null);
});

test("Unknown allocation does not authorize waiver fee", () => {
  assert.equal(allocate(null).waiverFeeMillions, null);
});

test("Negative remaining salary rejected", () => {
  const result = allocate(-1);

  assert.equal(result.valid, false);
  assert.match(result.reason!, /Invalid/);
});

test("Negative fractional salary rejected", () => {
  assert.equal(allocate(-0.001).valid, false);
});

test("Positive infinity rejected", () => {
  assert.equal(allocate(Infinity).valid, false);
});

test("Negative infinity rejected", () => {
  assert.equal(allocate(-Infinity).valid, false);
});

test("NaN salary rejected", () => {
  assert.equal(allocate(NaN).valid, false);
});

test("Invalid salary cannot create financial obligations", () => {
  for (const amount of [-1, Infinity, -Infinity, NaN]) {
    const result = allocate(amount);

    assert.equal(result.remainingSalaryMillions, null);
    assert.equal(result.originatingRemainingSalaryMillions, null);
    assert.equal(result.acquiringRemainingSalaryMillions, null);
    assert.equal(result.waiverFeeMillions, null);
  }
});

test("Repeated calculations produce consistent results", () => {
  assert.deepEqual(
    allocate(12.5),
    allocate(12.5)
  );
});

test("Separate calculations remain independent", () => {
  const first = allocate(10);
  const second = allocate(20);

  assert.equal(first.acquiringRemainingSalaryMillions, 10);
  assert.equal(second.acquiringRemainingSalaryMillions, 20);
});

console.log(
  "\nRELEASE WAIVER SALARY ALLOCATION TESTS: PASS"
);
