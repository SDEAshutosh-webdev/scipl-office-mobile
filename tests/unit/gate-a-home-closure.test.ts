import fs from 'fs';
import path from 'path';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { queryKeys } from '@/core/query/keys';
import { i18n } from '@/i18n';
import en from '@/i18n/en.json';
import mr from '@/i18n/mr.json';

describe('Gate A — Home Integration Defect Closure', () => {
  it('A1: mockTransport.getDashboardHome excludes unrelated divisions/teams/projects when user only has tasks.assign.bulk on div_1', () => {
    const authContext: MockAuthContext = {
      userId: 'acc_scoped',
      employeeId: 'emp_101',
      organisationId: 'org_scipl',
      roleAssignments: [
        {
          roleId: 'role_div_lead',
          roleCode: 'DIV_LEAD',
          scopeType: 'division',
          scopeId: '1',
          capabilities: ['dashboard.view', 'divisions.view', 'tasks.assign', 'tasks.assign.bulk'],
        },
      ],
      memberships: {
        organisationId: 'org_scipl',
        divisionIds: ['1'],
        teamIds: [],
        projectIds: [],
      },
    };

    const res = mockTransport.getDashboardHome('today', undefined, authContext);
    expect(res.divisions.map((d) => d.id)).toEqual(['1']);
    expect(res.teams.every((t) => t.divisionId === '1')).toBe(true);
    expect(res.projects.every((p) => p.divisionId === '1')).toBe(true);
    expect(res.divisions.find((d) => d.id === '2')).toBeUndefined();
    expect(res.divisions.find((d) => d.id === '3')).toBeUndefined();
    expect(res.attendanceSummary.totalRecords).toBe(0);
  });

  it('A1: mockTransport.getDashboardHome denies unauthorized or revoked divisionId filter with 403', () => {
    const authContext: MockAuthContext = {
      userId: 'acc_scoped',
      employeeId: 'emp_101',
      organisationId: 'org_scipl',
      roleAssignments: [
        {
          roleId: 'role_div_lead',
          roleCode: 'DIV_LEAD',
          scopeType: 'division',
          scopeId: '1',
          capabilities: ['dashboard.view', 'divisions.view'],
        },
      ],
      memberships: {
        organisationId: 'org_scipl',
        divisionIds: ['1'],
        teamIds: [],
        projectIds: [],
      },
    };

    expect(() => mockTransport.getDashboardHome('today', '2', authContext)).toThrow(
      /outside the authenticated account scope/i
    );
  });

  it('A1: protected queryKeys.home includes account, organisation, permissionGeneration, and normalised filters', () => {
    const k1 = queryKeys.home('org_1', 'today', 'acc_1', 1, 'div_1');
    const k2 = queryKeys.home('org_1', 'today', 'acc_1', 2, 'div_1');
    const k3 = queryKeys.home('org_2', 'today', 'acc_1', 1, 'div_1');
    const k4 = queryKeys.home('org_1', 'week', 'acc_1', 1, null);

    expect(k1).not.toEqual(k2);
    expect(k1).not.toEqual(k3);
    expect(k1).not.toEqual(k4);
    expect(JSON.stringify(k4)).toContain('"divisionId":"all"');
  });

  it('A5: Plus Jakarta Sans and Playfair Display OFL font assets are installed and configured for Android and iOS', () => {
    const root = path.resolve(__dirname, '../..');
    expect(fs.existsSync(path.join(root, 'react-native.config.js'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'assets/fonts/PlusJakartaSans-Regular.ttf'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'assets/fonts/PlayfairDisplay-SemiBold.ttf'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'assets/fonts/PlusJakartaSans-OFL.txt'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'assets/fonts/PlayfairDisplay-OFL.txt'))).toBe(true);
    expect(
      fs.existsSync(path.join(root, 'android/app/src/main/assets/fonts/PlusJakartaSans-Regular.ttf'))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(root, 'android/app/src/main/assets/fonts/PlayfairDisplay-SemiBold.ttf'))
    ).toBe(true);

    const plist = fs.readFileSync(path.join(root, 'ios/SCIPLOffice/Info.plist'), 'utf8');
    expect(plist).toContain('PlusJakartaSans-Regular.ttf');
    expect(plist).toContain('PlayfairDisplay-SemiBold.ttf');
  });

  it('A5: English and Marathi translations cover all new nav and home keys', () => {
    expect(Object.keys(mr.nav).sort()).toEqual(Object.keys(en.nav).sort());
    expect(Object.keys(mr.home).sort()).toEqual(Object.keys(en.home).sort());
    i18n.setLanguage('mr');
    expect(i18n.t('nav.home')).toBe(mr.nav.home);
    i18n.setLanguage('en');
    expect(i18n.t('nav.home')).toBe(en.nav.home);
  });
});
