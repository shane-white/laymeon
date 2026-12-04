/** The Draft's Claude step in production: one prose call, like the Tailoring's `structureResume`. */
import { anthropic, CLAUDE_MODEL, getResponseText } from "@/lib/anthropic/client";
import type { DraftRequest, DraftWriter } from "./draft";
import type { DraftLength, DraftTone } from "./letter-plan";

const TONES: Record<DraftTone, string> = {
  warm: "Warm: friendly and personal, with genuine enthusiasm, but never gushing.",
  direct: "Direct: plain, confident and to the point. Short sentences, no filler.",
  formal: "Formal: polished and professional, as for a traditional employer. No contractions or slang.",
};

const LENGTHS: Record<DraftLength, string> = {
  short: "about 200 words",
  standard: "about 350 words",
};

const DRAFT_PROMPT = `You write a cover letter for a job seeker, from the plan they made for it.

The plan has:
- Highlights: the experience to feature, each with the job requirement it proves. Each is one line from the candidate's Career Story, which may hold labels, dates and IDs: describe the experience in plain words, never quote the line's format.
- Why this company: the candidate's own reasons for wanting this role at this company.
- Angle: one sentence that ties the letter together.

Rules:
- Make only claims the Highlights back up. Never invent experience, numbers, employers, dates, tools or results.
- Build the letter around the Angle. Feature every Highlight, showing how it proves its requirement.
- Use the candidate's Why this company in their own spirit; don't add reasons they didn't give.
- Write in the first person, as the candidate.
- Open with "Dear Hiring Manager," (or the hiring team at the company) and close with a sign-off such as "Sincerely," with no name after it.
- Use plain paragraphs only: no headings, bullets, Markdown, placeholders or brackets.
- Output only the letter, with no preamble or explanation.`;

function planText(request: DraftRequest): string {
  const highlights = request.highlights.map((h, i) => `${i + 1}. ${h.line}\n   Proves: ${h.requirement}`).join("\n");
  return [
    `<job>\nTitle: ${request.jobTitle ?? "(not given)"}\nCompany: ${request.company ?? "(not given)"}\n</job>`,
    `<highlights>\n${highlights}\n</highlights>`,
    `<why_this_company>\n${request.whyThisCompany}\n</why_this_company>`,
    `<angle>\n${request.angle}\n</angle>`,
    `Tone: ${TONES[request.tone]}\nLength: ${LENGTHS[request.length]}.`,
  ].join("\n\n");
}

export const claudeDraftWriter: DraftWriter = {
  async write(request) {
    const response = await anthropic.messages.create({
      model: CLAUDE_MODEL,
      // Thinking counts toward max_tokens alongside the letter.
      max_tokens: 8000,
      output_config: { effort: "low" },
      system: DRAFT_PROMPT,
      messages: [{ role: "user", content: planText(request) }],
    });
    return getResponseText(response).trim();
  },
};
