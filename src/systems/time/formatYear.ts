/**
 * Historical year formatting.
 *
 * Internally the timeline is a continuous signed number where negative values
 * are BCE. There is no year zero in the calendar, so the formatter maps the
 * interval (-1, 1) onto "1 BCE" / "1 CE" and never prints a bare 0.
 */
export function formatYear(year: number): string {
  if (!Number.isFinite(year)) return '—';
  const rounded = Math.round(year);

  if (rounded < 0) return `${Math.abs(rounded)} BCE`;
  if (rounded === 0) return year < 0 ? '1 BCE' : '1 CE';
  if (rounded < 1000) return `${rounded} CE`;
  return `${rounded}`;
}

/** Short form used on dense tick labels: "3200 BCE", "500 BCE", "200", "1945". */
export function formatYearCompact(year: number): string {
  const rounded = Math.round(year);
  if (rounded < 0) return `${Math.abs(rounded)} BCE`;
  if (rounded === 0) return '1 CE';
  return `${rounded}`;
}

export function formatYearRange(start: number, end?: number): string {
  if (end === undefined || end === null || !Number.isFinite(end) || Math.round(end) === Math.round(start)) {
    return formatYear(start);
  }
  const startsBce = Math.round(start) < 0;
  const endsBce = Math.round(end) < 0;
  // "500–200 BCE" reads better than "500 BCE–200 BCE"; keep both eras when they differ.
  if (startsBce && endsBce) {
    return `${Math.abs(Math.round(start))}–${formatYear(end)}`;
  }
  return `${formatYear(start)} – ${formatYear(end)}`;
}

/** Era label used by the readout beneath the date. */
export function eraLabel(year: number): string {
  if (year < -1200) return 'Early urban world';
  if (year < -300) return 'Classical foundations';
  if (year < 500) return 'Classical empires';
  if (year < 1000) return 'Post-classical worlds';
  if (year < 1450) return 'Connected Afro-Eurasia';
  if (year < 1750) return 'Oceanic connection';
  if (year < 1914) return 'Industry and empire';
  if (year < 1991) return 'World wars and independence';
  return 'The networked planet';
}
