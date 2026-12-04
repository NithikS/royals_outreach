"use server";

import { CURRENT_STUDENT_ID } from "@/lib/currentStudent";
import { buildPortfolioSnapshot, savePortfolio, type PortfolioMode } from "@/lib/portfolio";

/** A club tile on Export Portfolio: a club the student has approved hours in. */
export type ExportClub = {
  clubId: number;
  name: string;
  /** Bootstrap Icons name; clubs have no icon of their own yet. */
  icon: string;
  hours: number;
};

export type ExportOptionsData = {
  clubs: ExportClub[];
  totalHours: number;
};

export type CreatePortfolioResult = { success: true; code: string } | { success: false; error: string };

const CLUB_ICON = "people";

// The student's clubs with approved hours (deleted clubs and inactive memberships too, since
// those hours still print). Read from the same snapshot as the PDF so the totals always agree.
export const getExportOptions = async (): Promise<ExportOptionsData> => {
  const snapshot = await buildPortfolioSnapshot(CURRENT_STUDENT_ID, "all");
  const clubs = snapshot.clubs
    .map((c) => ({ clubId: c.clubId, name: c.name, icon: CLUB_ICON, hours: c.hours }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { clubs, totalHours: snapshot.totals.hours };
};

// Issues a portfolio: builds the snapshot, saves it under a new document number and returns the
// number for the download route. Custom portfolios only take clubs the student has hours in.
export const createPortfolio = async ({
  mode,
  clubIds,
}: {
  mode: PortfolioMode;
  clubIds: number[];
}): Promise<CreatePortfolioResult> => {
  if (mode !== "Full" && mode !== "Custom") return { success: false, error: "Choose Full or Custom Portfolio." };

  let picked: number[] = [];
  if (mode === "Custom") {
    picked = [...new Set(clubIds)].filter((id) => Number.isInteger(id));
    if (picked.length === 0) return { success: false, error: "Select at least one club." };

    const mine = new Set((await buildPortfolioSnapshot(CURRENT_STUDENT_ID, "all")).clubIds);
    if (picked.some((id) => !mine.has(id))) {
      return { success: false, error: "You can only include clubs where you have approved hours." };
    }
  }

  const snapshot = await buildPortfolioSnapshot(CURRENT_STUDENT_ID, mode === "Full" ? "all" : picked);
  if (snapshot.totals.hours <= 0) {
    return { success: false, error: "Your portfolio needs at least one approved hour." };
  }

  const code = await savePortfolio(CURRENT_STUDENT_ID, mode, picked, snapshot);
  return { success: true, code };
};
