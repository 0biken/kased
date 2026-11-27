const id = /^[\w.-]{1,100}$/;
const sha = /^[a-f0-9]{7,64}$/i;
const verdicts = ['pass', 'fail', 'partial', 'unavailable'];

function parseAudit(raw) {
  if (typeof raw !== 'string' || Buffer.byteLength(raw) > 100_000) {
    throw Error('Paste a Kased audit JSON document smaller than 100 KB.');
  }
  let audit;
  try { audit = JSON.parse(raw); } catch { throw Error('The audit is not valid JSON.'); }
  const exact = (value, keys) => value && typeof value === 'object' &&
    !Array.isArray(value) && Object.keys(value).every(key => keys.includes(key));
  const matches = (pattern, value) => typeof value === 'string' && pattern.test(value);
  const text = (value, limit) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit;
  if (!exact(audit, ['schema', 'auditId', 'revision', 'completedAt', 'coverage', 'verdict', 'policyVersion', 'findings']) ||
      audit.schema !== 'kased.audit/v1' || !matches(id, audit.auditId) || !matches(sha, audit.revision) ||
      !matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/, audit.completedAt) ||
      !Number.isFinite(Date.parse(audit.completedAt)) ||
      !['complete', 'partial'].includes(audit.coverage) || !verdicts.includes(audit.verdict) ||
      (audit.verdict === 'pass' && audit.coverage !== 'complete') ||
      (audit.verdict === 'unavailable' ? audit.policyVersion !== null :
        !Number.isSafeInteger(audit.policyVersion) || audit.policyVersion < 1) ||
      !Array.isArray(audit.findings) || audit.findings.length > 50) {
    throw Error('The audit metadata does not match kased.audit/v1.');
  }
  const seen = new Set();
  const findings = audit.findings.map(finding => {
    if (!exact(finding, ['fingerprint', 'title', 'status', 'evidence', 'source']) ||
        !matches(id, finding.fingerprint) || seen.has(finding.fingerprint) || !text(finding.title, 180) ||
        !text(finding.evidence, 1500) ||
        !['blocking', 'warning', 'verified'].includes(finding.status) ||
        (finding.status === 'blocking' && audit.verdict === 'pass') ||
        (finding.source !== undefined && !text(finding.source, 300))) {
      throw Error('The audit contains an invalid or duplicate finding.');
    }
    seen.add(finding.fingerprint);
    const { fingerprint, title, status, evidence, source } = finding;
    return source === undefined ? { fingerprint, title, status, evidence } : { fingerprint, title, status, evidence, source };
  }).sort((a, b) => a.fingerprint.localeCompare(b.fingerprint, 'en'));
  return {
    schema: audit.schema, auditId: audit.auditId, revision: audit.revision.toLowerCase(),
    completedAt: new Date(audit.completedAt).toISOString(), coverage: audit.coverage,
    verdict: audit.verdict, policyVersion: audit.policyVersion, findings,
  };
}

function releaseState(audits) {
  const history = [...audits].sort((a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt) ||
    a.auditId.localeCompare(b.auditId, 'en'));
  const blockers = new Map();
  const findings = new Map();
  for (const audit of history) {
    for (const finding of audit.findings) {
      const row = { ...finding, revision: audit.revision, completedAt: audit.completedAt };
      if (finding.status === 'blocking') blockers.set(finding.fingerprint, row);
      if (finding.status === 'verified') {
        const previous = blockers.get(finding.fingerprint);
        if (!previous || audit.coverage !== 'complete' || !['pass', 'fail'].includes(audit.verdict) ||
            previous.revision === audit.revision ||
            Date.parse(previous.completedAt) >= Date.parse(audit.completedAt)) continue;
        blockers.delete(finding.fingerprint);
      }
      findings.set(finding.fingerprint, row);
    }
  }
  const latest = history.at(-1) ?? null;
  return {
    latest: latest && { ...latest, findings: undefined },
    blockers: [...blockers.values()],
    findings: [...findings.values()],
    history: history.reverse().map(({ auditId, revision, completedAt, coverage, verdict }) =>
      ({ auditId, revision, completedAt, coverage, verdict })),
  };
}

async function importAudit(prefix, audit, { get, create }) {
  const key = prefix + audit.auditId;
  try {
    await create(key, audit);
    return 'imported';
  } catch (error) {
    const existing = await get(key);
    if (!existing) throw error;
    if (JSON.stringify(parseAudit(JSON.stringify(existing))) !== JSON.stringify(parseAudit(JSON.stringify(audit)))) {
      throw Error('That audit ID already contains different evidence.');
    }
    return 'unchanged';
  }
}

module.exports = { parseAudit, releaseState, importAudit };
