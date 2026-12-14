/**
 * OpenAPI Contract Code Generator for SCIPL Office
 *
 * Reads: SCIPL-Office-Agent-Pack/contracts/openapi-draft.json
 * Generates:
 *   - src/contracts/generated/types.ts
 *   - src/contracts/generated/api-client.ts
 */

const fs = require('fs');
const path = require('path');

const SPEC_PATH = path.resolve(__dirname, '../SCIPL-Office-Agent-Pack/contracts/openapi-draft.json');
const OUTPUT_DIR = path.resolve(__dirname, '../src/contracts/generated');

if (!fs.existsSync(SPEC_PATH)) {
  console.error(`Spec file not found at: ${SPEC_PATH}`);
  process.exit(1);
}

const spec = JSON.parse(fs.readFileSync(SPEC_PATH, 'utf8'));

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function resolveType(schema) {
  if (!schema) return 'any';

  if (schema.$ref) {
    const parts = schema.$ref.split('/');
    return parts[parts.length - 1];
  }

  if (schema.enum) {
    return schema.enum.map((v) => JSON.stringify(v)).join(' | ');
  }

  if (schema.anyOf || schema.oneOf) {
    const list = schema.anyOf || schema.oneOf;
    return list.map(resolveType).join(' | ');
  }

  const type = schema.type;

  if (Array.isArray(type)) {
    return type
      .map((t) => {
        if (t === 'null') return 'null';
        return resolveType({ ...schema, type: t });
      })
      .join(' | ');
  }

  switch (type) {
    case 'string':
      return 'string';
    case 'integer':
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'array':
      return `${resolveType(schema.items)}[]`;
    case 'object':
      if (schema.properties) {
        const requiredProps = new Set(schema.required || []);
        const propLines = Object.entries(schema.properties).map(([name, propSchema]) => {
          const isReq = requiredProps.has(name);
          const opt = isReq ? '' : '?';
          return `  ${name}${opt}: ${resolveType(propSchema)};`;
        });
        return `{\n${propLines.join('\n')}\n}`;
      }
      if (schema.additionalProperties) {
        return `Record<string, ${resolveType(schema.additionalProperties)}>`;
      }
      return 'Record<string, any>';
    default:
      return 'any';
  }
}

// 1. Generate types.ts
const typesHeader = `/**
 * Auto-generated TypeScript definitions from OpenAPI 3.1 contract.
 * Source: SCIPL-Office-Agent-Pack/contracts/openapi-draft.json
 *
 * DO NOT EDIT MANUALLY. Regenerate using: npm run generate:contracts
 */

`;

const schemas = spec.components?.schemas || {};
const typeDeclarations = Object.entries(schemas).map(([name, schema]) => {
  const tsType = resolveType(schema);
  const doc = schema.description ? `/** ${schema.description} */\n` : '';

  if (schema.type === 'object' && schema.properties) {
    const requiredProps = new Set(schema.required || []);
    const propLines = Object.entries(schema.properties).map(([propName, propSchema]) => {
      const isReq = requiredProps.has(propName);
      const opt = isReq ? '' : '?';
      const propDoc = propSchema.description ? `  /** ${propSchema.description} */\n` : '';
      return `${propDoc}  ${propName}${opt}: ${resolveType(propSchema)};`;
    });
    return `${doc}export interface ${name} {\n${propLines.join('\n')}\n}`;
  }

  return `${doc}export type ${name} = ${tsType};`;
});

const typesContent = typesHeader + typeDeclarations.join('\n\n') + '\n';
fs.writeFileSync(path.join(OUTPUT_DIR, 'types.ts'), typesContent, 'utf8');
console.log(`Generated types.ts with ${Object.keys(schemas).length} schemas.`);

// 2. Generate api-client.ts
const clientHeader = `/**
 * Auto-generated Typed API Client from OpenAPI 3.1 contract.
 * Source: SCIPL-Office-Agent-Pack/contracts/openapi-draft.json
 *
 * DO NOT EDIT MANUALLY. Regenerate using: npm run generate:contracts
 */

import { apiClient } from '@/core/api/client';
import * as T from './types';

export const ApiEndpoints = {
`;

const pathEntries = Object.entries(spec.paths || {});
const endpointMethods = pathEntries
  .map(([pathUrl, pathItem]) => {
    const methods = Object.entries(pathItem).filter(([m]) => ['get', 'post', 'put', 'patch', 'delete'].includes(m));
    const lines = methods.map(([method, op]) => {
      const opId = op.operationId || `${method}_${pathUrl.replace(/[^a-zA-Z0-9]/g, '_')}`;
      return `  // [${method.toUpperCase()}] ${pathUrl} - ${op.summary || opId}
  ${opId}: async (params?: Record<string, any>, body?: any, config?: any) => {
    let url = '${pathUrl}';
    if (params) {
      Object.keys(params).forEach((key) => {
        if (url.includes('{' + key + '}')) {
          url = url.replace('{' + key + '}', encodeURIComponent(params[key]));
        }
      });
    }
    return apiClient.${method}(url${method !== 'get' && method !== 'delete' ? ', body' : ''}, config);
  },`;
    });
    return lines.join('\n');
  })
  .filter(Boolean)
  .join('\n\n');

const clientFooter = `
};
`;

const clientContent = clientHeader + endpointMethods + clientFooter;
fs.writeFileSync(path.join(OUTPUT_DIR, 'api-client.ts'), clientContent, 'utf8');
console.log(`Generated api-client.ts for ${pathEntries.length} endpoints.`);

console.log('Contract codegen completed successfully.');
