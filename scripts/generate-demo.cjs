const { createHash } = require('node:crypto');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { parseAudit } = require('../src/audits.cjs');

const examples = [
  { key: 'checkout', title: 'Checkout omits the handling fee', input: [1000, 100], expected: 1100,
    before: subtotal => subtotal, after: (subtotal, fee) => subtotal + fee, source: 'Checkout total calculation' },
  { key: 'inventory', title: 'Inventory incorrectly includes reserved units', input: [20, 4], expected: 16,
    before: units => units, after: (units, reserved) => units - reserved, source: 'Available inventory calculation' },
];
const folder = join(__dirname, '..', 'fixtures');
mkdirSync(folder, { recursive: true });
for (const example of examples) {
  for (const phase of ['before', 'after']) {
    const implementation = example[phase];
    const observed = implementation(...example.input);
    const passed = observed === example.expected;
    if (passed !== (phase === 'after')) throw Error('Unexpected demo test result.');
    const audit = parseAudit(JSON.stringify({
      schema: 'kased.audit/v1', auditId: example.key + '-' + phase,
      revision: createHash('sha256').update(implementation.toString()).digest('hex'),
      completedAt: phase === 'before' ? '2026-11-27T09:00:00Z' : '2026-11-27T10:00:00Z',
      coverage: 'complete', verdict: passed ? 'pass' : 'fail', policyVersion: 1,
      findings: [{ fingerprint: example.key, title: example.title, status: passed ? 'verified' : 'blocking',
        evidence: 'Expected ' + example.expected + ', observed ' + observed + '. Demonstration QA check.',
        source: example.source }],
    }));
    writeFileSync(join(folder, audit.auditId + '.json'), JSON.stringify(audit, null, 2) + '\n');
    console.log(audit.auditId + ' ' + audit.verdict.toUpperCase());
  }
}
