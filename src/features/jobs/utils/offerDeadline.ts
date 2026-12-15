import type { OfferDetails } from "@/types/offerDetails";

const DEADLINE_LABEL = "Date de fin de diffusion";
const DAY_MS = 86_400_000;

export interface OfferDeadline {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  /** Short, action-oriented label. */
  label: string;
  daysLeft: number;
  urgent: boolean;
  expired: boolean;
}

/** `24/12/2026` (Forem display format) or an ISO date. */
function parseDeadline(value: string | undefined): Date | null {
  if (!value) return null;

  const french = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (french) {
    const date = new Date(`${french[3]}-${french[2]}-${french[1]}T23:59:59Z`);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const iso = new Date(value);
  return Number.isNaN(iso.getTime()) ? null : iso;
}

/**
 * Closing date of an offer, from the detail highlights.
 *
 * The date is the one piece of the offer that creates urgency, so it gets its own
 * small model instead of being buried in the "informations complémentaires" list.
 */
export function getOfferDeadline(
  details: OfferDetails | null,
  now: Date = new Date(),
): OfferDeadline | null {
  const raw = details?.highlights.find((item) => item.label === DEADLINE_LABEL)?.value;
  const date = parseDeadline(raw);
  if (!date) return null;

  // Calendar days, not fractional milliseconds: "tomorrow at 23:59" is one day,
  // and today is "Dernier jour" whatever the current hour is.
  const startOfDay = (value: Date) =>
    Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const daysLeft = Math.round((startOfDay(date) - startOfDay(now)) / DAY_MS);

  if (daysLeft < 0) {
    return {
      date: date.toISOString().slice(0, 10),
      label: "Offre clôturée",
      daysLeft,
      urgent: false,
      expired: true,
    };
  }

  const label =
    daysLeft === 0
      ? "Dernier jour"
      : daysLeft === 1
        ? "Clôture demain"
        : `Clôture dans ${daysLeft} j`;

  return {
    date: date.toISOString().slice(0, 10),
    label,
    daysLeft,
    urgent: daysLeft <= 7,
    expired: false,
  };
}
