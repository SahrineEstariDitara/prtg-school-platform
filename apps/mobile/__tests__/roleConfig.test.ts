import {
  canUserVerifyIncident,
  getRoleCapabilities,
} from '../src/navigation/roleConfig';
import { extractIncidentRouteFromNotificationData } from '../src/navigation/guards';
import type { RoleCode, UserProfile } from '../src/shared/types/domain';

function makeUser(roleCode: RoleCode, permissions: string[]): UserProfile {
  return {
    id: 1,
    username: roleCode,
    email: null,
    full_name: roleCode,
    is_active: true,
    is_on_duty: true,
    role: { id: 1, code: roleCode, name: roleCode },
    permissions,
    scope_type: roleCode === 'admin' ? 'global' : 'regional',
    regions: [],
  };
}

describe('Role-aware navigation & 3-role RBAC guard (Proposal Skripsi Tabel 3.1)', () => {
  test('Admin has global admin capabilities but NEVER canVerifyIncident', () => {
    const caps = getRoleCapabilities('admin');
    expect(caps.canManageAdmin).toBe(true);
    expect(caps.isGlobalScope).toBe(true);
    expect(caps.canVerifyIncident).toBe(false);
    expect(caps.canManageAssignment).toBe(false);
    expect(caps.visibleTabs).toContain('admin');
    expect(caps.visibleTabs).not.toContain('queue');

    // Even if server permissions array were mistakenly mutated, UI guard still blocks Admin
    const adminUser = makeUser('admin', ['incidents.verify', 'users.manage']);
    expect(canUserVerifyIncident(adminUser)).toBe(false);
  });

  test('Supervisor can verify incidents and manage assignments within assigned regions', () => {
    const sup = makeUser('supervisor', ['incidents.verify', 'assignments.manage']);
    const caps = getRoleCapabilities('supervisor');

    expect(canUserVerifyIncident(sup)).toBe(true);
    expect(caps.canManageAssignment).toBe(true);
    expect(caps.canVerifyIncident).toBe(true);
    expect(caps.isGlobalScope).toBe(false);
  });

  test('Teknisi can respond, submit resolution, and use offline drafts but cannot verify', () => {
    const tek = makeUser('teknisi', ['responses.create', 'resolution.submit']);
    const caps = getRoleCapabilities('teknisi');
    expect(caps.canRespondIncident).toBe(true);
    expect(caps.canSubmitResolution).toBe(true);
    expect(caps.canUseOfflineDrafts).toBe(true);
    expect(caps.canVerifyIncident).toBe(false);
    expect(canUserVerifyIncident(tek)).toBe(false);
    expect(caps.queueTabTitle).toBe('Draft Offline');
  });

  test('Notification deep-link extractor handles incident_id and deep_link URI safely', () => {
    expect(extractIncidentRouteFromNotificationData({ incident_id: 42 })).toBe('/incidents/42');
    expect(
      extractIncidentRouteFromNotificationData({ deep_link: 'prtgschool://incidents/108' }),
    ).toBe('/incidents/108');
    expect(extractIncidentRouteFromNotificationData({ incident_id: 'invalid' })).toBeNull();
    expect(extractIncidentRouteFromNotificationData(null)).toBeNull();
  });
});
