const test = require('node:test');
const assert = require('node:assert/strict');
const { convert } = require('../scripts/convert-report.cjs');

const report = {
  schema: 'kase.report/v1', auditId: 'qa-1', files: [{ markdown: 'Raw report text' }],
  summary: { gate: { outcome: 'PASS', policyVersion: 2 } },
};
const evidence = {
  auditId: 'qa-1', revision: 'abcd1234', completedAt: '2026-11-27T11:00:00Z',
  coverage: 'complete', findings: [],
};

test('uses Kase gate data and carries over only the explicit evidence fields', () => {
  const converted = convert(report, evidence);
  assert.equal(converted.verdict, 'pass');
  assert.equal(converted.policyVersion, 2);
  assert.equal(Object.hasOwn(converted, 'files'), false);
  assert.throws(() => convert(report, { ...evidence, auditId: 'qa-2' }), /same audit/);
});

test('missing gate data cannot be treated as a pass', () => {
  const converted = convert({ ...report, summary: { gate: null } }, evidence);
  assert.equal(converted.verdict, 'unavailable');
  assert.equal(converted.policyVersion, null);
});
