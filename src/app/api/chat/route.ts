import { createClient } from "@/lib/supabase/server";
import { anthropic } from "@ai-sdk/anthropic";
import { CLAUDE_MODEL } from "@/lib/anthropic/client";
import {
  streamText,
  tool,
  convertToModelMessages,
  stepCountIs,
  createIdGenerator,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { formatMatchReportForChat } from "@/lib/match-report/chat";
import { matchReportDeps } from "@/lib/match-report/deps";
import { getMatchReport } from "@/lib/match-report/lifecycle";
import {
  describeDocument,
  resolveJobResume,
} from "@/lib/documents/resolve-job-resume";
import { shouldOfferInterviewPrep } from "@/lib/interview-prep/offer";
import { formatInterviewPrepForChat } from "@/lib/interview-prep/chat";
import { interviewPrepDeps } from "@/lib/interview-prep/deps";
import { DECK_KEYS, type InterviewPrep } from "@/lib/interview-prep/interview-prep";
import { addOwnQuestion, MAX_QUESTION_CHARS } from "@/lib/interview-prep/practice/operations";
import { withStuckResearchFailed } from "@/lib/interview-prep/sections";
import { supabaseInterviewPrepStore } from "@/lib/interview-prep/supabase-store";
import { formatLetterPlanForChat } from "@/lib/letter-plan/chat";
import { letterPlanDeps } from "@/lib/letter-plan/deps";
import { getLetterPlan } from "@/lib/letter-plan/lifecycle";
import { BRAND_NAME } from "@/lib/brand";
import { careerStoryPromptSection } from "@/lib/profile/prompt-section";
import { loadProfile } from "@/lib/profile/rebuild";

// Adding a Practice card waits for its hint: one more Claude call.
export const maxDuration = 120;

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const {
    messages,
    userJobId,
    conversationId,
  }: { messages: UIMessage[]; userJobId: string; conversationId: string } =
    await req.json();

  if (!userJobId) {
    return new Response("Missing userJobId", { status: 400 });
  }
  if (!z.uuid().safeParse(conversationId).success) {
    return new Response("Invalid conversationId", { status: 400 });
  }

  // Load job context
  const { data: userJob } = await supabase
    .from("user_job_listings")
    .select(
      `
      id, status, custom_job_title, custom_job_company,
      interview_suggestions, notes, resume_document_id,
      job_listing:job_listings (
        id, url, extracted_job_title, extracted_company_name, description
      )
    `,
    )
    .eq("id", userJobId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .single();

  if (!userJob) {
    return new Response("Job not found", { status: 404 });
  }

  // The Job's selected Resume, or the default.
  const { resume } = await resolveJobResume(supabase, user.id, userJob);

  // The Career Story (with the user's removals left out). A problem loading it
  // shouldn't stop the chat.
  const careerStory = await careerStoryPromptSection(() => loadProfile(supabase, user.id), "chat");

  const listing = userJob.job_listing as unknown as {
    id: string;
    url: string | null;
    extracted_job_title: string;
    extracted_company_name: string | null;
    description: string | null;
  };

  // Undefined when it couldn't be loaded, so the older suggestions aren't shown in its place.
  let interviewPrep: InterviewPrep | null | undefined;
  try {
    const saved = await supabaseInterviewPrepStore(supabase, user.id).find(userJobId);
    interviewPrep = saved && withStuckResearchFailed(saved, new Date().toISOString());
  } catch (err) {
    console.error("Failed to load the Interview Prep for chat", err);
  }

  // The Match Report for the Job's Resume. Left out if it couldn't be loaded.
  const matchReport = await getMatchReport(matchReportDeps(supabase, user.id), userJobId);
  if (!matchReport.ok) console.error("Failed to load the Match Report for chat", matchReport.kind);

  // The Letter Plan and its Draft, read only. Left out if they couldn't be loaded.
  const letterPlan = await getLetterPlan(letterPlanDeps(supabase, user.id), userJobId);
  if (!letterPlan.ok) console.error("Failed to load the Letter Plan for chat", letterPlan.kind);

  const title = userJob.custom_job_title || listing.extracted_job_title;
  const company =
    userJob.custom_job_company || listing.extracted_company_name || "Unknown";

  let systemPrompt = `You are a helpful job search assistant for the ${BRAND_NAME} app. You are helping the user with a specific job application.`;

  if (resume?.parsed_markdown) {
    systemPrompt += `\n\n## User's Resume: ${describeDocument(resume)}\n${resume.parsed_markdown}`;
  }
  if (careerStory) {
    systemPrompt += `\n\n${careerStory}\n\nUse the Career Story as extra context, for example when suggesting what a cover letter could say.`;
  }

  systemPrompt += `\n\n## Current Job
- **Title**: ${title}
- **Company**: ${company}
- **Status**: ${userJob.status}
- **URL**: ${listing.url || "Not available"}

## Job Description
${listing.description || "No description available."}`;

  if (matchReport.ok) {
    systemPrompt += `\n\n${formatMatchReportForChat(matchReport)}`;
  }
  if (letterPlan.ok) {
    systemPrompt += `\n\n${formatLetterPlanForChat(letterPlan)}`;
  }
  if (interviewPrep) {
    systemPrompt += `\n\n## Interview Prep\n${formatInterviewPrepForChat(interviewPrep)}`;
  } else if (interviewPrep === null && userJob.interview_suggestions) {
    // Shown read-only until the Job has an Interview Prep.
    systemPrompt += `\n\n## Older Interview Suggestions (read-only)\n${userJob.interview_suggestions}`;
  }
  if (userJob.notes) {
    systemPrompt += `\n\n## User Notes\n${userJob.notes}`;
  }

  systemPrompt += `\n\n## Instructions
- Answer questions about the job, company, and application process.
- Use the search_web tool when the user asks about company information, salary data, interview experiences, or other external information.
- Use update_job_status when the user asks to change their application status.
- You can't edit the Match Report; to refresh it, tell the user to click Re-analyze on the Resume Match tab. Resume changes for this job are made one Suggestion at a time in the Tailoring tab.
- Use the Letter Plan and its Draft to coach the user on their cover letter, for example whether the Angle is too vague or the Draft backs up its claims. You can't change the plan or the Draft: suggest wording, and the user makes changes in the Cover Letter tab.
- Use the Interview Prep to help the user practice. For example, offer to talk through cards they marked Practice more.
- Use add_practice_card when the user asks for a question to practice, such as "add a question about my career gap". Add one card per question they ask for, and none they didn't ask for.
- You can't change the Process or Company research, the hints or the marks. To refresh the research, tell the user to click Refresh in the Interview Prep tab.
- Format responses in markdown when appropriate.
- Be concise since you are in a side panel with limited width.`;

  const tools = {
    search_web: tool({
      description:
        "Search the web for information about a company, role, industry, or any job-related topic. Use this when the user asks about company culture, recent news, salary ranges, interview experiences, etc.",
      inputSchema: z.object({
        query: z.string().describe("The search query"),
      }),
      execute: async ({ query }) => {
        const { firecrawl } = await import("@/lib/firecrawl/client");
        const results = await firecrawl.search(query, { limit: 5 });
        const webResults = results.web;
        if (!webResults || webResults.length === 0) {
          return { results: "No results found." };
        }
        return {
          results: webResults.map((r) => ({
            url: "url" in r ? r.url : undefined,
            title: "title" in r ? r.title : undefined,
            snippet: "description" in r ? r.description : undefined,
          })),
        };
      },
    }),

    update_job_status: tool({
      description:
        "Update the status of the current job application. Use when the user asks to change the job status. Valid statuses: interested, applied, interviewing, closed.",
      inputSchema: z.object({
        status: z
          .enum(["interested", "applied", "interviewing", "closed"])
          .describe("The new status for the job"),
      }),
      execute: async ({ status }) => {
        const { error } = await supabase
          .from("user_job_listings")
          .update({ status })
          .eq("id", userJobId)
          .eq("user_id", user.id);
        if (error) return { success: false, error: error.message };
        if (status !== "interviewing") return { success: true, newStatus: status };

        // Offer Interview Prep in words only: Prepare costs searches and tokens, and is started from its tab.
        const { data: prep, error: prepError } = await supabase
          .from("interview_preps")
          .select("user_job_id")
          .eq("user_id", user.id)
          .eq("user_job_id", userJobId)
          .maybeSingle();
        const offer =
          !prepError &&
          shouldOfferInterviewPrep({ from: userJob.status, to: status, hasInterviewPrep: !!prep });
        return {
          success: true,
          newStatus: status,
          ...(offer && {
            interviewPrep:
              "This Job has no Interview Prep yet. Ask whether they'd like to start preparing: they can click Prepare in the Interview Prep tab, which looks up the company's interview process and recent news. Don't research it yourself.",
          }),
        };
      },
    }),

    add_practice_card: tool({
      description:
        "Add a question to one of the Interview Prep's Practice Decks, the same way the user adds their own question. A hint built from the user's Career Story is written for it. Use only when the user asks for a question to practice.",
      inputSchema: z.object({
        deck: z
          .enum(DECK_KEYS)
          .describe(
            "behavioral: Behavioral. role: Role & technical. company: About this company. ask: Questions to ask them.",
          ),
        question: z
          .string()
          .max(MAX_QUESTION_CHARS)
          .describe("The interview question, worded the way an interviewer would ask it"),
      }),
      execute: async ({ deck, question }) => {
        const result = await addOwnQuestion(interviewPrepDeps(supabase, user.id), userJobId, deck, question);
        if (!result.ok) return { success: false, error: result.message };
        const text = question.trim();
        const card = result.prep?.sections.practice.data?.cards.findLast(
          (c) => c.own && c.deck === deck && c.question === text,
        );
        return {
          success: true,
          deck,
          question: text,
          hint:
            card?.hintStatus === "ready"
              ? "Written."
              : "Not written yet. The user can try again from the card in the Practice tab.",
        };
      },
    }),
  };

  // The system prompt is rebuilt from the job on every request, and the tools can
  // change the job (status, Practice cards). Claude rejects replayed thinking blocks
  // once the system prompt has changed since they were produced, so earlier
  // turns are sent without their reasoning. Reasoning within this turn's tool
  // steps is still passed along.
  const history = messages.map((m) =>
    m.role === "assistant"
      ? { ...m, parts: m.parts.filter((p) => p.type !== "reasoning") }
      : m,
  );

  const result = streamText({
    model: anthropic(CLAUDE_MODEL),
    system: systemPrompt,
    messages: await convertToModelMessages(history),
    tools,
    stopWhen: stepCountIs(5),
    // The provider doesn't know this model ID and would default to 4096 tokens,
    // which now has to cover thinking as well as the reply.
    maxOutputTokens: 16000,
    providerOptions: {
      anthropic: { effort: "low" },
    },
    onFinish: ({ finishReason }) => {
      if (finishReason === "content-filter") {
        console.warn("Claude declined a chat request", { userJobId, conversationId });
      }
    },
  });

  // Finish generating (and saving) even if the client navigates away mid-stream.
  result.consumeStream();

  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    generateMessageId: createIdGenerator({ prefix: "msg", size: 16 }),
    onFinish: async ({ messages: finalMessages }) => {
      const { error } = await supabase.from("job_chat_messages").upsert(
        finalMessages.map((m) => ({
          user_id: user.id,
          user_job_id: userJobId,
          conversation_id: conversationId,
          message_id: m.id,
          role: m.role,
          message: m,
        })),
        { onConflict: "conversation_id,message_id", ignoreDuplicates: true },
      );
      if (error) console.error("Failed to save chat messages", error);
    },
  });
}
