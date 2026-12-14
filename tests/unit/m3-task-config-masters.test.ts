import { apiClient } from '@/core/api/client';
import { queryKeys } from '@/core/query/keys';
import {
  createCodeNameDescOrderSchema,
  createLevelCatalogFormSchema,
  createWorkHistoryChangeTypeFormSchema,
  createWorkStatusFormSchema,
  workStatusDtoSchema,
} from '@/contracts/taskConfig';
import { taskConfigRepository } from '@/features/masters/repositories/taskConfig.repository';
import { canAccessRoute } from '@/navigation/navigationRegistry';
import enJson from '@/i18n/en.json';
import mrJson from '@/i18n/mr.json';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return collectKeys(v as Record<string, unknown>, path);
    }
    return [path];
  });
}

describe('M3 — Task Configuration Masters', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('routes all 6 M3 catalogue APIs through central apiClient and validates responses with Zod', async () => {
    const getSpy = jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: {
          items: [
            {
              id: 1,
              statusCode: 'OPEN',
              statusName: 'Open',
              scopeType: 'WORK_ITEM',
              category: 'TODO',
              colorHex: '#2563EB',
              displayOrder: 1,
              isInitialState: true,
              isClosedState: false,
              isActive: true,
            },
          ],
          totalCount: 1,
          pageNumber: 1,
          pageSize: 20,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false,
        },
      })
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: {
          items: [{ id: 2, typeCode: 'TASK', typeName: 'Task', displayOrder: 1, isActive: true }],
          totalCount: 1,
          pageNumber: 1,
          pageSize: 20,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false,
        },
      })
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: {
          items: [
            {
              id: 3,
              priorityCode: 'HIGH',
              priorityName: 'High',
              priorityLevel: 2,
              colorHex: '#DC2626',
              displayOrder: 1,
              isActive: true,
            },
          ],
          totalCount: 1,
          pageNumber: 1,
          pageSize: 20,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false,
        },
      })
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: {
          items: [
            {
              id: 4,
              severityCode: 'CRITICAL',
              severityName: 'Critical',
              severityLevel: 1,
              colorHex: '#B91C1C',
              displayOrder: 1,
              isActive: true,
            },
          ],
          totalCount: 1,
          pageNumber: 1,
          pageSize: 20,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false,
        },
      })
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: {
          items: [
            {
              id: 5,
              typeCode: 'BLOCKS',
              typeName: 'Blocks',
              displayOrder: 1,
              isActive: true,
            },
          ],
          totalCount: 1,
          pageNumber: 1,
          pageSize: 20,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false,
        },
      })
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: {
          items: [
            {
              id: 6,
              changeTypeCode: 'STATUS_CHANGED',
              changeTypeName: 'Status Changed',
              category: 'WORKFLOW',
              displayOrder: 1,
              isActive: true,
            },
          ],
          totalCount: 1,
          pageNumber: 1,
          pageSize: 20,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false,
        },
      });

    const statuses = await taskConfigRepository.workStatuses.list({
      scopeType: 'WORK_ITEM',
      category: 'TODO',
    });
    const itemTypes = await taskConfigRepository.workItemTypes.list();
    const priorities = await taskConfigRepository.workPriorities.list();
    const severities = await taskConfigRepository.workSeverities.list();
    const depTypes = await taskConfigRepository.workDependencyTypes.list();
    const historyTypes = await taskConfigRepository.workHistoryChangeTypes.list({
      category: 'WORKFLOW',
    });

    expect(statuses.items[0].statusCode).toBe('OPEN');
    expect(itemTypes.items[0].typeCode).toBe('TASK');
    expect(priorities.items[0].priorityCode).toBe('HIGH');
    expect(severities.items[0].severityCode).toBe('CRITICAL');
    expect(depTypes.items[0].typeCode).toBe('BLOCKS');
    expect(historyTypes.items[0].changeTypeCode).toBe('STATUS_CHANGED');

    expect(getSpy).toHaveBeenNthCalledWith(1, '/api/WorkStatuses', expect.any(Object));
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/WorkItemTypes', expect.any(Object));
    expect(getSpy).toHaveBeenNthCalledWith(3, '/api/WorkPriorities', expect.any(Object));
    expect(getSpy).toHaveBeenNthCalledWith(4, '/api/WorkSeverities', expect.any(Object));
    expect(getSpy).toHaveBeenNthCalledWith(5, '/api/WorkDependencyTypes', expect.any(Object));
    expect(getSpy).toHaveBeenNthCalledWith(6, '/api/WorkHistoryChangeTypes', expect.any(Object));
  });

  it('validates M3 form schemas and rejects malformed WorkStatus payloads', () => {
    expect(() => workStatusDtoSchema.parse({ id: 0, statusCode: '' })).toThrow();

    const statusSchema = createWorkStatusFormSchema({
      codeRequired: 'req',
      codeMax: 'max',
      nameRequired: 'req',
      nameMax: 'max',
      scopeRequired: 'req',
      scopeMax: 'max',
      categoryRequired: 'req',
      categoryMax: 'max',
      colorInvalid: 'hex',
      displayOrderInvalid: 'int',
      descriptionMax: 'max',
    });
    expect(
      statusSchema.safeParse({
        statusCode: 'IN_PROGRESS',
        statusName: 'In Progress',
        scopeType: 'WORK_ITEM',
        category: 'IN_PROGRESS',
        colorHex: 'not-hex',
        displayOrder: '1',
      }).success
    ).toBe(false);
    expect(
      statusSchema.safeParse({
        statusCode: 'IN_PROGRESS',
        statusName: 'In Progress',
        scopeType: 'WORK_ITEM',
        category: 'IN_PROGRESS',
        colorHex: '#2563EB',
        displayOrder: '1',
      }).success
    ).toBe(true);

    const codeNameSchema = createCodeNameDescOrderSchema({
      codeRequired: 'req',
      codeMax: 'max',
      nameRequired: 'req',
      nameMax: 'max',
      descriptionMax: 'max',
      displayOrderInvalid: 'int',
    });
    expect(codeNameSchema.safeParse({ typeCode: '', typeName: 'Task', displayOrder: '0' }).success).toBe(false);

    const levelSchema = createLevelCatalogFormSchema({
      codeRequired: 'req',
      codeMax: 'max',
      nameRequired: 'req',
      nameMax: 'max',
      levelInvalid: 'int',
      colorInvalid: 'hex',
      displayOrderInvalid: 'int',
    });
    expect(
      levelSchema.safeParse({
        code: 'P1',
        name: 'Urgent',
        level: '-1',
        colorHex: '#DC2626',
        displayOrder: '0',
      }).success
    ).toBe(false);

    const historySchema = createWorkHistoryChangeTypeFormSchema({
      codeRequired: 'req',
      codeMax: 'max',
      nameRequired: 'req',
      nameMax: 'max',
      categoryMax: 'max',
      descriptionMax: 'max',
      displayOrderInvalid: 'int',
    });
    expect(
      historySchema.safeParse({
        changeTypeCode: 'REASSIGNED',
        changeTypeName: 'Reassigned',
        category: 'ASSIGNMENT',
        displayOrder: '2',
      }).success
    ).toBe(true);
  });

  it('enforces M3 route guards and scoped query keys', () => {
    const m3Routes = [
      'WorkStatusMaster',
      'WorkItemTypeMaster',
      'WorkPriorityMaster',
      'WorkSeverityMaster',
      'WorkDependencyTypeMaster',
      'WorkHistoryChangeTypeMaster',
    ] as const;

    for (const r of m3Routes) {
      expect(
        canAccessRoute(r, {
          isAuthenticated: true,
          organisationId: 'SCPL',
          sessionSource: 'real',
          isMasterAdmin: true,
          isSuperAdmin: true,
          canSee: () => false,
          canAccess: () => false,
        })
      ).toBe(true);

      expect(
        canAccessRoute(r, {
          isAuthenticated: true,
          organisationId: 'SCPL',
          sessionSource: null,
          isMasterAdmin: true,
          isSuperAdmin: true,
          canSee: () => true,
          canAccess: () => true,
        })
      ).toBe(false);

      expect(
        canAccessRoute(r, {
          isAuthenticated: true,
          organisationId: 'SCPL',
          sessionSource: 'real',
          isMasterAdmin: false,
          isSuperAdmin: false,
          canSee: () => false,
          canAccess: () => false,
        })
      ).toBe(false);
    }

    expect(queryKeys.taskConfigList('SCPL', '2', 3, 'workStatuses', { pageNumber: 1 })).toEqual([
      'org',
      'SCPL',
      'taskConfig',
      '2',
      'perm:3',
      'workStatuses',
      'list',
      { pageNumber: 1 },
    ]);
    expect(queryKeys.taskCatalogs('SCPL', '2', 3)).toEqual([
      'org',
      'SCPL',
      'tasks',
      'catalogs',
      '2',
      'perm:3',
    ]);
  });

  it('maintains 100% EN/MR key parity across all 6 M3 namespaces, common, and auth', () => {
    const masterNamespaces = [
      'common',
      'workStatus',
      'workItemType',
      'workPriority',
      'workSeverity',
      'workDependencyType',
      'workHistoryChangeType',
    ] as const;

    for (const ns of masterNamespaces) {
      const enKeys = collectKeys(
        (enJson.masters as Record<string, Record<string, unknown>>)[ns]
      ).sort();
      const mrKeys = collectKeys(
        (mrJson.masters as Record<string, Record<string, unknown>>)[ns]
      ).sort();
      expect(enKeys).toEqual(mrKeys);
    }

    expect(collectKeys(enJson.auth as Record<string, unknown>).sort()).toEqual(
      collectKeys(mrJson.auth as Record<string, unknown>).sort()
    );
  });
});
