/** The Match Report module's Claude steps in production: the existing generation, unchanged. */
import { generateMatchReport } from "./generate";
import type { MatchReportSteps } from "./match-report";

export const claudeMatchReportSteps: MatchReportSteps = {
  generate: (input) =>
    generateMatchReport(input, {
      onRating: (rating) => console.info(`Match report Requirements rated by ${rating.model}`),
    }),
};
