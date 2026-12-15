/**
 * Single source for which backend Screens.ScreenCode values open each destination.
 * Used by both the dock registry and the route guards so they cannot drift apart.
 */
export const SCREEN_CODES = {
  home: ['DASHBOARD', 'HOME', 'OVERVIEW'],
  tasks: ['TASKS', 'TASKS_PROJECTS', 'MY_TASKS'],
  attendance: ['ATTENDANCE', 'ATTENDANCE_PULSE'],
  people: ['TEAMS_STAFF', 'PEOPLE', 'EMPLOYEES', 'DIRECTORY'],
  teams: ['TEAMS', 'TEAMS_STAFF'],
  projects: ['TASKS_PROJECTS'],
  alerts: ['NOTIFICATIONS', 'ALERTS'],
  compare: ['REPORTS', 'REPORTS_ANALYTICS', 'COMPARE'],
  trends: ['REPORTS_ANALYTICS', 'TRENDS'],
  masters: ['MASTERS', 'SYSTEM_CONFIG', 'SECURITY_RBAC', 'MASTERS_HUB'],
  profile: ['PROFILE', 'SETTINGS'],
};
