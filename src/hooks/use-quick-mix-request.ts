"use client";

import { create } from "zustand";

/**
 * A request, from the Job header's Practice button, to start a Quick mix in a
 * Job's Interview Prep. The Interview Prep tab opens its Practice section, and
 * the Practice list starts the Quick mix once its cards are shown, then clears
 * the request.
 */
interface QuickMixRequestState {
  /** The Job (`user_job_listings.id`) to start a Quick mix for. */
  jobId: string | null;
  request: (jobId: string) => void;
  clear: () => void;
}

export const useQuickMixRequest = create<QuickMixRequestState>((set) => ({
  jobId: null,
  request: (jobId) => set({ jobId }),
  clear: () => set({ jobId: null }),
}));
