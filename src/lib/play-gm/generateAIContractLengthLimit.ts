export function generateAIContractLengthLimit(
  age: number | null,
  marketYears: number,
  currentOfferYears: number
) {
  if (
    age !== null &&
    (!Number.isFinite(age) || age <= 0)
  ) {
    throw new Error("Invalid player age.");
  }

  if (
    !Number.isInteger(marketYears) ||
    marketYears < 1 ||
    marketYears > 15
  ) {
    throw new Error("Invalid market contract length.");
  }

  if (
    !Number.isInteger(currentOfferYears) ||
    currentOfferYears < 1 ||
    currentOfferYears > 15
  ) {
    throw new Error("Invalid current contract length.");
  }

  const effectiveAge = age ?? 30;

  const ageBasedMaximumYears =
    effectiveAge <= 25 ? 15 :
    effectiveAge <= 27 ? 12 :
    effectiveAge <= 29 ? 10 :
    effectiveAge <= 31 ? 8 :
    effectiveAge <= 33 ? 6 :
    effectiveAge <= 35 ? 4 :
    effectiveAge <= 37 ? 3 :
    effectiveAge <= 39 ? 2 :
    1;

  const marketBasedMaximumYears = Math.min(
    15,
    marketYears + 2
  );

  const maximumContractYears = Math.max(
    currentOfferYears,
    Math.min(
      ageBasedMaximumYears,
      marketBasedMaximumYears
    )
  );

  return {
    age,
    effectiveAge,
    ageEstimated: age === null,
    marketYears,
    currentOfferYears,
    ageBasedMaximumYears,
    marketBasedMaximumYears,
    maximumContractYears,
    additionalYearsAllowed:
      maximumContractYears - currentOfferYears,
    canIncreaseContractLength:
      maximumContractYears > currentOfferYears,
    existingOfferExceedsAgeLimit:
      currentOfferYears > ageBasedMaximumYears,
  };
}
