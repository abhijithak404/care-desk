import type { UserRole } from '@/types/clinic';
import type { TeamMessage } from '@/types/comms';
import { ROLE_LABEL } from '@/lib/permissions';
import { formatDateShort, formatTime12 } from '@/lib/dates';

export const TEAM_ROLES: UserRole[] = ['admin', 'doctor', 'nurse', 'receptionist'];

export const ROLE_TONE: Record<UserRole, 'violet' | 'sky' | 'brand' | 'amber'> = {
  admin: 'violet',
  receptionist: 'sky',
  doctor: 'brand',
  nurse: 'amber',
};

export function rolePlural(role: UserRole): string {
  return `${ROLE_LABEL[role].toLowerCase()}s`;
}

export function joinAnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** "Doctors can message nurses and admins." */
export function messagingRuleText(role: UserRole, messageRoles: UserRole[]): string {
  if (messageRoles.length === 0) return `${ROLE_LABEL[role]}s can’t start direct chats.`;
  return `${ROLE_LABEL[role]}s can message ${joinAnd(messageRoles.map(rolePlural))}.`;
}

/** Today → "2:30 PM", otherwise a short date. */
export function listTime(m: TeamMessage | undefined, today: string): string {
  if (!m) return '';
  return m.date === today ? formatTime12(m.time) : formatDateShort(m.date);
}

/** "Dr. Ananya Rao" → "Dr. Ananya", "Nisha Thomas, RN" → "Nisha". */
export function shortName(fullName: string): string {
  const parts = fullName.replace(/,.*$/, '').trim().split(/\s+/);
  return /^Dr\.?$/i.test(parts[0] ?? '') && parts[1] ? `Dr. ${parts[1]}` : (parts[0] ?? fullName);
}
