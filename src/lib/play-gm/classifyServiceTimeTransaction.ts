import { getMLBTeamLeague } from "./getMLBTeamLeague";

export type GMServiceTimeTransaction = {
  id: number;
  date: string;
  effectiveDate?: string;
  typeCode: string;
  description?: string;
  fromTeam?: { id: number };
  toTeam?: { id: number };
};

export type GMServiceTimeEvent =
  | "enter-mlb"
  | "leave-mlb"
  | "preserve-service"
  | "organization-change"
  | "requires-review"
  | "ignore";

function isMLBTeam(id: number | undefined): boolean {
  if (id === undefined) return false;

  try {
    getMLBTeamLeague(id);
    return true;
  } catch {
    return false;
  }
}

export function classifyServiceTimeTransaction(
  transaction: GMServiceTimeTransaction
) {
  const fromMLB = isMLBTeam(transaction.fromTeam?.id);
  const toMLB = isMLBTeam(transaction.toTeam?.id);

  const description =
    (transaction.description ?? "").toLowerCase();

  let event: GMServiceTimeEvent = "ignore";

  switch (transaction.typeCode) {
    case "NUM":
      break;

    case "SGN":
      if (
        /amateur|minor league contract|minor-league contract/.test(description)
      ) {
        break;
      }

      if (fromMLB || toMLB) {
        event = "requires-review";
      }
      break;

    case "ASG":
      if (
        /invited non-roster/.test(description) &&
        /spring training/.test(description)
      ) {
        break;
      }

      if (/rehab assignment|rehabilitation assignment/.test(description)) {
        if (fromMLB || toMLB) {
          event = "preserve-service";
        }
        break;
      }

      if (fromMLB || toMLB) {
        event = "requires-review";
      }
      break;

    case "DFA":
      if (
        /elected free agency|declared free agency/.test(description)
      ) {
        event = "leave-mlb";
      } else if (fromMLB || toMLB) {
        event = "requires-review";
      }
      break;

    case "SE":
    case "CU":
      if (toMLB) event = "enter-mlb";
      break;

    case "OPT":
    case "OUT":
      if (fromMLB && !toMLB) {
        event = "leave-mlb";
      } else if (fromMLB || toMLB) {
        event = "requires-review";
      }
      break;

    case "TR":
      if (fromMLB || toMLB) {
        event = "organization-change";
      }
      break;

    case "SC":
      if (!toMLB) break;

      if (
        /injured list|disabled list|paternity list|bereavement list/.test(
          description
        )
      ) {
        event = "preserve-service";
      } else {
        event = "requires-review";
      }
      break;

    default:
      if (fromMLB || toMLB) {
        event = "requires-review";
      }
  }

  const dateConflict =
    transaction.effectiveDate !== undefined &&
    transaction.effectiveDate !== transaction.date;

  return {
    transactionId: transaction.id,
    event,
    transactionDate: transaction.date,
    effectiveDate: transaction.effectiveDate ?? null,
    dateConflict,
    requiresReview:
      event === "requires-review" ||
      (
        dateConflict &&
        event !== "ignore" &&
        event !== "preserve-service"
      ),
  };
}
