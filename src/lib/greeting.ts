/** Time-of-day greeting, e.g. "Good afternoon". */
export function greetingFor(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Shift label shown next to the date. */
export function shiftFor(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Morning shift';
  if (h < 17) return 'Afternoon shift';
  return 'Evening shift';
}

/** "Tue, 15 Dec" */
export function shortDate(date: Date = new Date()): string {
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

/**
 * Friendly name for greetings: "Dr. Vikram Menon" → "Dr. Menon",
 * "Nisha Thomas, RN" → "Nina", "Kavya Hegde" → "Claire".
 */
export function greetingName(fullName?: string | null): string {
  if (!fullName) return 'there';
  const clean = fullName.split(',')[0].trim();
  const parts = clean.split(/\s+/);
  if (/^dr\.?$/i.test(parts[0]) && parts.length > 1) {
    return `Dr. ${parts[parts.length - 1]}`;
  }
  return parts[0];
}
