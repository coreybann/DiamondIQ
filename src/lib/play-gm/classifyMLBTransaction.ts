import type { MLBTransaction } from "./loadMLBTransactions";

export type MLBRosterTransactionAction =
  | "designate"
  | "release"
  | "outright"
  | "select"
  | "major-league-signing"
  | "minor-league-signing"
  | "ignore";

export function classifyMLBTransaction(
  transaction: MLBTransaction
): MLBRosterTransactionAction {
  switch (transaction.typeCode) {
    case "DES":
      return "designate";

    case "DFA":
    case "REL":
      return "release";

    case "OUT":
      return "outright";

    case "SE":
      return "select";

    case "SFA":
      return /minor[ -]league contract/i.test(transaction.description)
        ? "minor-league-signing"
        : "major-league-signing";

    default:
      return "ignore";
  }
}
