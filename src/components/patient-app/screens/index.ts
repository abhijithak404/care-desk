import type { RouteMap, ScreenSpec } from '../core/registry';
import { onboardingRoutes, onboardingScreens } from './onboarding';
import { homeRoutes, homeScreens } from './home';
import { doctorsRoutes, doctorsScreens } from './doctors';
import { bookingRoutes, bookingScreens } from './booking';
import { appointmentsRoutes, appointmentsScreens } from './appointments';
import { dayofRoutes, dayofScreens } from './dayof';
import { visitsRoutes, visitsScreens } from './visits';
import { recordsRoutes, recordsScreens } from './records';
import { messagesRoutes, messagesScreens } from './messages';
import { familyRoutes, familyScreens } from './family';
import { profileRoutes, profileScreens } from './profile';
import { helpRoutes, helpScreens } from './help';
import { systemRoutes, systemScreens } from './system';

export const ROUTES: RouteMap = {
  ...onboardingRoutes,
  ...homeRoutes,
  ...doctorsRoutes,
  ...bookingRoutes,
  ...appointmentsRoutes,
  ...dayofRoutes,
  ...visitsRoutes,
  ...recordsRoutes,
  ...messagesRoutes,
  ...familyRoutes,
  ...profileRoutes,
  ...helpRoutes,
  ...systemRoutes,
};

export const SCREENS: ScreenSpec[] = [
  ...onboardingScreens,
  ...homeScreens,
  ...doctorsScreens,
  ...bookingScreens,
  ...appointmentsScreens,
  ...dayofScreens,
  ...visitsScreens,
  ...recordsScreens,
  ...messagesScreens,
  ...familyScreens,
  ...profileScreens,
  ...helpScreens,
  ...systemScreens,
];
