export const COMPANY_FRESHNESS_DAYS = 30;
export const CONTACT_FRESHNESS_DAYS = 90;

function ageDays(value: string | Date | null | undefined): number | null {
  if (!value) return null;
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return null;
  return (Date.now() - time) / (24 * 60 * 60 * 1000);
}

/** A company is stale when its OSM profile is old or its latest contact is old. */
export function isCompanyStale(
  lastSeenAt: string | Date | null,
  lastContactAt: string | Date | null,
): boolean {
  const companyAge = ageDays(lastSeenAt);
  const contactAge = ageDays(lastContactAt);

  if (companyAge === null) return true;
  if (companyAge > COMPANY_FRESHNESS_DAYS) return true;
  if (contactAge !== null && contactAge > CONTACT_FRESHNESS_DAYS) return true;
  return false;
}
