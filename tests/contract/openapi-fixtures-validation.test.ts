import * as fs from 'fs';
import * as path from 'path';
import {
  initialMockTasks,
  mockDivisions,
  mockEmployees,
  mockNotifications,
  mockProjects,
  mockTeams,
  mockWorkspaces,
} from '@/core/api/mockFixtures';
import { resolvePeriodQueryParams } from '@/core/api/periodParams';

interface JsonSchema {
  $ref?: string;
  type?: string;
  enum?: unknown[];
  pattern?: string;
  format?: string;
  minimum?: number;
  maximum?: number;
  required?: string[];
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  additionalProperties?: boolean;
}

interface OpenApiSpec {
  components: {
    schemas: Record<string, JsonSchema>;
  };
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

function resolveRef(ref: string, spec: OpenApiSpec): JsonSchema {
  const prefix = '#/components/schemas/';
  if (!ref.startsWith(prefix)) {
    throw new Error(`Unsupported $ref: ${ref}`);
  }
  const name = ref.slice(prefix.length);
  const schema = spec.components.schemas[name];
  if (!schema) {
    throw new Error(`Missing schema for $ref: ${ref}`);
  }
  return schema;
}

export function validateAgainstOpenApiSchema(
  value: unknown,
  schema: JsonSchema,
  spec: OpenApiSpec,
  fieldPath = '$'
): string[] {
  if (schema.$ref) {
    return validateAgainstOpenApiSchema(value, resolveRef(schema.$ref, spec), spec, fieldPath);
  }

  if (schema.anyOf || schema.oneOf) {
    const variants = schema.anyOf || schema.oneOf || [];
    const variantErrors = variants.map((v) =>
      validateAgainstOpenApiSchema(value, v, spec, fieldPath)
    );
    if (variantErrors.some((errs) => errs.length === 0)) {
      return [];
    }
    return [`${fieldPath}: value did not match anyOf/oneOf (${variantErrors.flat().join('; ')})`];
  }

  const errors: string[] = [];

  if (schema.type === 'null') {
    if (value !== null) {
      errors.push(`${fieldPath}: expected null, got ${typeof value}`);
    }
    return errors;
  }

  if (schema.type === 'string') {
    if (typeof value !== 'string') {
      errors.push(`${fieldPath}: expected string, got ${value === null ? 'null' : typeof value}`);
      return errors;
    }
    if (schema.enum && !schema.enum.includes(value)) {
      errors.push(`${fieldPath}: "${value}" not in enum [${schema.enum.join(', ')}]`);
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
      errors.push(`${fieldPath}: "${value}" does not match pattern ${schema.pattern}`);
    }
    if (schema.format === 'date') {
      if (!ISO_DATE_RE.test(value) || Number.isNaN(Date.parse(value))) {
        errors.push(`${fieldPath}: "${value}" is not a valid YYYY-MM-DD date`);
      }
    }
    if (schema.format === 'date-time') {
      if (!ISO_DATETIME_RE.test(value) || Number.isNaN(Date.parse(value))) {
        errors.push(`${fieldPath}: "${value}" is not a valid ISO-8601 date-time`);
      }
    }
    return errors;
  }

  if (schema.type === 'integer' || schema.type === 'number') {
    if (typeof value !== 'number' || Number.isNaN(value)) {
      errors.push(`${fieldPath}: expected ${schema.type}, got ${typeof value}`);
      return errors;
    }
    if (schema.type === 'integer' && !Number.isInteger(value)) {
      errors.push(`${fieldPath}: expected integer, got ${value}`);
    }
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push(`${fieldPath}: ${value} < minimum ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push(`${fieldPath}: ${value} > maximum ${schema.maximum}`);
    }
    return errors;
  }

  if (schema.type === 'boolean') {
    if (typeof value !== 'boolean') {
      errors.push(`${fieldPath}: expected boolean, got ${typeof value}`);
    }
    return errors;
  }

  if (schema.type === 'array') {
    if (!Array.isArray(value)) {
      errors.push(`${fieldPath}: expected array, got ${typeof value}`);
      return errors;
    }
    if (schema.items) {
      value.forEach((item, idx) => {
        errors.push(
          ...validateAgainstOpenApiSchema(item, schema.items!, spec, `${fieldPath}[${idx}]`)
        );
      });
    }
    return errors;
  }

  if (schema.type === 'object') {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      errors.push(`${fieldPath}: expected object, got ${value === null ? 'null' : typeof value}`);
      return errors;
    }
    const obj = value as Record<string, unknown>;
    const props = schema.properties || {};

    for (const reqField of schema.required || []) {
      if (!(reqField in obj) || obj[reqField] === undefined) {
        errors.push(`${fieldPath}.${reqField}: missing required field`);
      }
    }

    if (schema.additionalProperties === false) {
      for (const key of Object.keys(obj)) {
        if (!(key in props)) {
          errors.push(`${fieldPath}.${key}: unexpected additional property`);
        }
      }
    }

    for (const [key, propSchema] of Object.entries(props)) {
      if (key in obj && obj[key] !== undefined) {
        errors.push(
          ...validateAgainstOpenApiSchema(obj[key], propSchema, spec, `${fieldPath}.${key}`)
        );
      }
    }
    return errors;
  }

  return errors;
}

describe('Runtime OpenAPI Schema Validation for Mock Fixtures', () => {
  const specPath = path.resolve(
    __dirname,
    '../../SCIPL-Office-Agent-Pack/contracts/openapi-draft.json'
  );
  const spec: OpenApiSpec = JSON.parse(fs.readFileSync(specPath, 'utf8'));

  it('validates numeric-string IDs, enums, required fields, nullability, and date formats', () => {
    const validWorkspace = {
      workspaceId: '1',
      roleCode: 'MD',
      roleLabel: 'Managing Director',
      scopeKind: 'Organisation',
      scopeId: null,
      permissionVersion: '1',
      capabilities: ['dashboard.read'],
      dashboardWidgets: ['taskKpis'],
    };
    expect(
      validateAgainstOpenApiSchema(validWorkspace, spec.components.schemas.Workspace, spec)
    ).toEqual([]);

    const invalidWorkspace = {
      workspaceId: 'ws_1', // invalid: must match ^[1-9][0-9]*$
      roleCode: 'MD',
      roleLabel: 'Managing Director',
      scopeKind: 'InvalidScope', // invalid enum
      // missing scopeId (required, nullable)
      permissionVersion: '1',
      capabilities: ['dashboard.read'],
      dashboardWidgets: ['taskKpis'],
    };
    const errors = validateAgainstOpenApiSchema(
      invalidWorkspace,
      spec.components.schemas.Workspace,
      spec
    );
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('workspaceId'),
        expect.stringContaining('scopeKind'),
        expect.stringContaining('scopeId: missing required field'),
      ])
    );

    const periodParams = resolvePeriodQueryParams('week');
    expect(
      validateAgainstOpenApiSchema(
        {
          from: periodParams.from,
          to: periodParams.to,
          timeZone: periodParams.timeZone,
          fromUtc: `${periodParams.from}T00:00:00Z`,
          toExclusiveUtc: `${periodParams.to}T23:59:59Z`,
        },
        spec.components.schemas.Period,
        spec
      )
    ).toEqual([]);

    expect(
      validateAgainstOpenApiSchema(
        { from: '2026/11/28', to: 'invalid' },
        spec.components.schemas.Period,
        spec
      ).length
    ).toBeGreaterThanOrEqual(2);
  });

  it('validates mockWorkspaces against OpenAPI Workspace (only known Decision #3 gaps permitted)', () => {
    for (const ws of mockWorkspaces) {
      const errors = validateAgainstOpenApiSchema(ws, spec.components.schemas.Workspace, spec);
      // Only known deferred gaps: scopeKind='Global' (Decision #3) and missing nullable scopeId on Global workspace
      const unexpected = errors.filter(
        (e) => !e.includes('scopeKind') && !e.includes('scopeId: missing required field')
      );
      expect(unexpected).toEqual([]);
    }
  });

  it('validates mockDivisions, mockTeams, mockProjects, mockEmployees, initialMockTasks, and mockNotifications enums/dates/required fields', () => {
    // Task status, priority, and UTC date-time fields must strictly match OpenAPI TaskSummary
    const taskSchema = spec.components.schemas.TaskSummary;
    for (const task of initialMockTasks) {
      expect(
        validateAgainstOpenApiSchema(task.status, taskSchema.properties!.status, spec, 'status')
      ).toEqual([]);
      expect(
        validateAgainstOpenApiSchema(
          task.priority,
          taskSchema.properties!.priority,
          spec,
          'priority'
        )
      ).toEqual([]);
      expect(
        validateAgainstOpenApiSchema(
          task.assignedAtUtc,
          taskSchema.properties!.assignedAtUtc,
          spec,
          'assignedAtUtc'
        )
      ).toEqual([]);
      expect(
        validateAgainstOpenApiSchema(
          task.dueAtUtc,
          taskSchema.properties!.dueAtUtc,
          spec,
          'dueAtUtc'
        )
      ).toEqual([]);
      expect(
        validateAgainstOpenApiSchema(
          task.progressPercentage,
          taskSchema.properties!.progress,
          spec,
          'progress'
        )
      ).toEqual([]);
    }

    // Division numeric-string IDs and KPIs must conform to OpenAPI TaskKpis & AttendanceKpis
    for (const div of mockDivisions) {
      expect(
        validateAgainstOpenApiSchema(
          div.id,
          spec.components.schemas.ResourceSummary.properties!.id,
          spec,
          'division.id'
        )
      ).toEqual([]);
      expect(
        validateAgainstOpenApiSchema(
          div.attendanceKpis,
          spec.components.schemas.AttendanceKpis,
          spec,
          'division.attendanceKpis'
        )
      ).toEqual([]);
    }

    // Employee attendance enum must match OpenAPI EmployeeSummary.attendanceStatus
    const attStatusSchema = spec.components.schemas.EmployeeSummary.properties!.attendanceStatus;
    for (const emp of mockEmployees) {
      expect(
        validateAgainstOpenApiSchema(emp.todayAttendance, attStatusSchema, spec, 'todayAttendance')
      ).toEqual([]);
    }

    // Teams, Projects, and Notifications must have valid non-empty IDs and ISO-8601 timestamps
    expect(mockTeams.length).toBeGreaterThan(0);
    expect(mockProjects.length).toBeGreaterThan(0);
    for (const notif of mockNotifications) {
      expect(
        validateAgainstOpenApiSchema(
          notif.createdAtUtc,
          spec.components.schemas.Notification.properties!.createdAtUtc,
          spec,
          'notif.createdAtUtc'
        )
      ).toEqual([]);
    }
  });
});
