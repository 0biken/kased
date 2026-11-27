const test = require('node:test');
const assert = require('node:assert/strict');
const { parseAudit, releaseState, importAudit } = require('../src/audits.cjs');
const blocked = { schema: 'kased.audit/v1', auditId: 'a', revision: 'abcdef1', completedAt: '2026-12-01T10:00:00Z', coverage: 'complete', verdict: 'fail', policyVersion: 1, findings: [
  { fingerprint: 'total-check', title: 'Checkout total differs', evidence: 'Expected 11, observed 10', status: 'blocking' }
] };
const later = { ...blocked, auditId: 'b', revision: 'abcdef2', completedAt: '2026-12-01T11:00:00Z', verdict: 'pass', findings: [] };

test('validates the contract and rejects inconsistent or unsafe evidence', () => {
  assert.equal(parseAudit(JSON.stringify(blocked)).auditId, 'a');
  assert.throws(() => parseAudit(JSON.stringify({ ...blocked, coverage: 'partial', verdict: 'pass' })));
  assert.throws(() => parseAudit(JSON.stringify({ ...blocked, findings: [...blocked.findings, ...blocked.findings] })));
  assert.throws(() => parseAudit(JSON.stringify({ ...blocked, rawRequest: 'secret' })));
});

test('keeps a blocker until explicit verification on a different fully tested build', () => {
  const partial = { ...later, coverage: 'partial', verdict: 'partial', findings: [{ ...blocked.findings[0], status: 'verified' }] };
  assert.equal(releaseState([partial, blocked]).blockers.length, 1);
  assert.equal(releaseState([later, blocked]).blockers.length, 1);
  const verified = { ...later, findings: [{ ...blocked.findings[0], status: 'verified' }] };
  assert.equal(releaseState([verified, blocked]).blockers.length, 0);
  assert.equal(releaseState([{ ...verified, revision: blocked.revision }, blocked]).blockers.length, 1);
  assert.equal(releaseState([{ ...verified, completedAt: blocked.completedAt }, blocked]).blockers.length, 1);
});

test('ignores identical reimports and rejects conflicting audit IDs', async () => {
  const records = new Map();
  const get = key => records.get(key);
  const create = (key, audit) => {
    if (records.has(key)) throw Error('exists');
    records.set(key, audit);
  };
  assert.equal(await importAudit('project:version:', blocked, { get, create }), 'imported');
  assert.equal(await importAudit('project:version:', blocked, { get, create }), 'unchanged');
  await assert.rejects(importAudit('project:version:', { ...blocked, revision: 'aaaaaaa' }, { get, create }), /different evidence/);
});
