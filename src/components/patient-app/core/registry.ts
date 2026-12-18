import type React from 'react';

export type ModuleKey =
  | 'onboarding'
  | 'home'
  | 'doctors'
  | 'booking'
  | 'appointments'
  | 'dayof'
  | 'visits'
  | 'records'
  | 'messages'
  | 'family'
  | 'profile'
  | 'help'
  | 'system';

export const MODULES: { key: ModuleKey; title: string; blurb: string }[] = [
  { key: 'onboarding', title: 'Onboarding & sign-in', blurb: 'Phone OTP, profile setup, linking a clinic record, consent and app lock.' },
  { key: 'home', title: 'Home', blurb: 'A calm “today” screen that changes with the visit: upcoming, checked in, with the doctor, or nothing booked.' },
  { key: 'doctors', title: 'Find a doctor', blurb: 'Search by name, specialty or symptom, filter, and see who is free soonest.' },
  { key: 'booking', title: 'Booking (hero flow)', blurb: 'Four steps, one minute: who, when, details, confirm. Slot held for 3 minutes.' },
  { key: 'appointments', title: 'Appointments', blurb: 'Upcoming and past visits, details, reschedule, cancel, calendar and directions.' },
  { key: 'dayof', title: 'Day of the visit', blurb: 'Check in, live queue position and wait, delays, “your turn”, visit complete.' },
  { key: 'visits', title: 'Visit summaries & medicines', blurb: 'Plain-language summaries, prescriptions, reminders and the dose log.' },
  { key: 'records', title: 'Records vault', blurb: 'Reports, uploads, scanner, sharing with expiry and an access log, health log.' },
  { key: 'messages', title: 'Messages', blurb: 'Ask the clinic follow-up questions, with an always-visible emergency notice.' },
  { key: 'family', title: 'Family & caregivers', blurb: 'Children and parents in one account, with permissions the adult controls.' },
  { key: 'profile', title: 'Profile & settings', blurb: 'Personal details, health basics, privacy, language, text size and simple mode.' },
  { key: 'help', title: 'Help & feedback', blurb: 'FAQ, contact, emergency info, ratings and problem reports.' },
  { key: 'system', title: 'System states', blurb: 'Offline, updates, maintenance, permissions, errors and session expiry.' },
];

/** One frame on the screens page. */
export interface ScreenSpec {
  /** Unique, kebab-case. */
  id: string;
  module: ModuleKey;
  /** Short name shown under the frame, e.g. "Home · checked in". */
  name: string;
  /** One line on what the screen is for or what to notice. */
  note?: string;
  /** Route name in the prototype this screen corresponds to (opens it on click). */
  route?: string;
  routeParams?: Record<string, string>;
  /** Render the screen in a fixed state. Runs inside a StaticRouter. */
  render: () => React.ReactNode;
  /** Mark the 20–25 hero screens for the overview strip. */
  hero?: boolean;
}

/** Live routes for the prototype. */
export type RouteMap = Record<string, React.ComponentType>;
