import type { Metadata } from "next";
import { FeatureDeck } from "@/components/marketing/feature-deck";
import { BRAND_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: `${BRAND_NAME}: feature tour`,
  description: `A click-through tour of ${BRAND_NAME}, from your Documents to Interview Prep.`,
};

/** The feature tour deck, made to be embedded in an iframe. Public, no sign-in. */
export default function TourPage() {
  return <FeatureDeck />;
}
