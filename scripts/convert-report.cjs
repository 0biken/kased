const { readFileSync } = require('node:fs');
const { parseAudit } = require('../src/audits.cjs');

function convert(report, evidence) {
  if (report?.schema !== 'kase.report/v1' || report.auditId !== evidence?.auditId) {
    throw Error('Provide a Kase v1 report and an evidence record for the same audit.');
  }
  const gate = report.summary?.gate;
  return parseAudit(JSON.stringify({
    schema: 'kased.audit/v1',
    auditId: report.auditId,
    revision: evidence.revision,
    completedAt: evidence.completedAt,
    coverage: evidence.coverage,
    verdict: gate?.outcome?.toLowerCase() ?? 'unavailable',
    policyVersion: gate?.policyVersion ?? null,
    findings: evidence.findings,
  }));
}

if (require.main === module) {
  try {
    if (process.argv.length !== 4) throw Error('Usage: node scripts/convert-report.cjs kase-report.json evidence.json');
    const [report, evidence] = process.argv.slice(2).map(path => JSON.parse(readFileSync(path, 'utf8')));
    console.log(JSON.stringify(convert(report, evidence), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { convert };
