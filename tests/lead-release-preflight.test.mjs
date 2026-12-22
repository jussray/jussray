import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const template = JSON.parse(readFileSync(new URL('../wrangler.leads.example.jsonc', import.meta.url), 'utf8'));

test('lead release template fixes one receiver, one dedicated D1 binding and one intended route', () => {
  assert.equal(template.name, 'jussco-lead-receiver');
  assert.equal(template.main, 'workers/lead-receiver.mjs');
  assert.deepEqual(template.d1_databases, [{
    binding: 'DB', database_name: 'jussco-leads',
    database_id: 'REPLACE_WITH_NEW_DEDICATED_D1_DATABASE_ID',
  }]);
  assert.deepEqual(template.routes, [{pattern: 'www.jussco.company/api/leads', zone_name: 'jussco.company'}]);
  assert.equal(template.d1_databases[0].database_id.match(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i), null,
    'A checked-in template must never silently become a deployable account-specific binding.');
});

test('lead release template retains the existing fail-closed rate limiter', () => {
  assert.deepEqual(template.ratelimits, [{
    name: 'LEAD_RATE_LIMITER', namespace_id: '20261219',
    simple: {limit: 10, period: 60},
  }]);
  assert.equal(Object.hasOwn(template, 'vars'), false);
});
