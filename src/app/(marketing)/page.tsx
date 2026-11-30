import type { Metadata } from "next";
import { Landing } from "@/components/marketing/landing";
import { BRAND_NAME } from "@/components/marketing/wordmark";

export const metadata: Metadata = {
  title: `${BRAND_NAME}: your next job is already in your story`,
  description:
    "Turn the resumes, cover letters and project write-ups you already have into one Career Story, then see how you fit every job you're chasing, using only what you've really done.",
};

export default function Home() {
  return <Landing />;
}
