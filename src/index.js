import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { kvs, WhereConditions } from '@forge/kvs';
import { createHash } from 'node:crypto';
import { parseAudit, releaseState, importAudit } from './audits.cjs';

const resolver = new Resolver();
const propertyKey = 'kased.remediation';
const numeric = /^\d+$/;
const fingerprintPattern = /^[\w.-]{1,100}$/;

async function jira(path, options) {
  return api.asUser().requestJira(path, options);
}

async function json(response, message) {
  if (!response.ok) throw Error(message + ' (Jira status ' + response.status + ').');
  return response.json();
}

async function project(context, administer = false) {
  const id = context.extension?.project?.id;
  if (typeof id !== 'string' || !numeric.test(id)) throw Error('Open Kased from a Jira project.');
  const permissions = administer ? 'BROWSE_PROJECTS,ADMINISTER_PROJECTS' : 'BROWSE_PROJECTS';
  const checks = await json(await jira(route`/rest/api/3/mypermissions?projectId=${id}&permissions=${permissions}`),
    'Could not check Jira project permissions');
  if (!checks.permissions?.BROWSE_PROJECTS?.havePermission ||
      (administer && !checks.permissions?.ADMINISTER_PROJECTS?.havePermission)) {
    throw Error(administer ? 'Importing audits requires Jira project administration permission.' : 'You cannot access this project.');
  }
  return id;
}

async function versions(id) {
  return json(await jira(route`/rest/api/3/project/${id}/versions`), 'Could not load Jira versions');
}

async function release(context, versionId, administer = false) {
  const projectId = await project(context, administer);
  if (typeof versionId !== 'string' || !numeric.test(versionId) ||
      !(await versions(projectId)).some(version => version.id === versionId)) {
    throw Error('Select a version in this Jira project.');
  }
  return { projectId, versionId, prefix: 'audit:' + projectId + ':' + versionId + ':' };
}

async function values(prefix) {
  const results = [];
  let cursor;
  do {
    let query = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
    if (cursor) query = query.cursor(cursor);
    const page = await query.getMany();
    results.push(...page.results.map(row => row.value));
    cursor = page.nextCursor;
  } while (cursor);
  return results;
}

async function issue(projectId, key) {
  if (typeof key !== 'string' || !/^(\d+|[A-Z][A-Z0-9_]*-\d+)$/.test(key)) {
    throw Error('Enter an issue key such as DEMO-12.');
  }
  const result = await json(await jira(route`/rest/api/3/issue/${key}?fields=project,fixVersions,status`), 'Could not read the Jira issue');
  if (result.fields.project.id !== projectId) throw Error('The issue must belong to this Jira project.');
  return result;
}

function linkKey(scope, fingerprint) {
  return 'link:' + scope.projectId + ':' + scope.versionId + ':' + fingerprint;
}

function reverseKey(projectId, issueId, versionId, fingerprint) {
  return 'issue:' + projectId + ':' + issueId + ':' + versionId + ':' + fingerprint;
}

async function attach(scope, fingerprint, result) {
  const record = { issueId: result.id, issueKey: result.key, versionId: scope.versionId, fingerprint };
  await kvs.set(reverseKey(scope.projectId, result.id, scope.versionId, fingerprint), record);
  await kvs.set(linkKey(scope, fingerprint), record);
  return record;
}

resolver.define('versions', async ({ context }) => {
  const id = await project(context);
  const [projectVersions, metadata] = await Promise.all([
    versions(id),
    json(await jira(route`/rest/api/3/issue/createmeta/${id}/issuetypes?maxResults=50`), 'Could not load issue types')
      .catch(() => ({ issueTypes: [] })),
  ]);
  return {
    versions: projectVersions.map(({ id, name }) => ({ id, name })),
    issueTypes: (metadata.issueTypes ?? []).filter(type => !type.subtask).map(({ id, name }) => ({ id, name })),
  };
});

resolver.define('release', async ({ context, payload }) => {
  const scope = await release(context, payload.versionId);
  const state = releaseState(await values(scope.prefix));
  const links = Object.create(null);
  for (const row of state.blockers) {
    const record = await kvs.get(linkKey(scope, row.fingerprint));
    if (!record?.issueId) continue;
    const response = await jira(route`/rest/api/3/issue/${record.issueId}?fields=project`);
    if (response.ok) {
      const linked = await response.json();
      if (linked.fields.project.id === scope.projectId) links[row.fingerprint] = linked.key;
    }
  }
  return { ...state, links };
});

resolver.define('import', async ({ context, payload }) => {
  const scope = await release(context, payload.versionId, true);
  return importAudit(scope.prefix, parseAudit(payload.raw), {
    get: key => kvs.get(key),
    create: (key, value) => kvs.set(key, value, { keyPolicy: 'FAIL_IF_EXISTS' }),
  });
});

resolver.define('remediate', async ({ context, payload }) => {
  const scope = await release(context, payload.versionId);
  const { fingerprint, issueType, issueKey } = payload;
  if (typeof fingerprint !== 'string' || !fingerprintPattern.test(fingerprint)) throw Error('Select a finding.');
  const { blockers } = releaseState(await values(scope.prefix));
  const finding = blockers.find(row => row.fingerprint === fingerprint);
  if (!finding) throw Error('This finding is no longer a blocker. Refresh the release.');
  const key = linkKey(scope, fingerprint);
  const existing = await kvs.get(key);
  if (existing?.issueId) return attach(scope, fingerprint, await issue(scope.projectId, existing.issueId));

  if (issueKey) {
    const candidate = await issue(scope.projectId, issueKey);
    if (!(candidate.fields.fixVersions ?? []).some(version => version.id === scope.versionId)) {
      throw Error('Set this Jira issue’s fix version to the selected release first.');
    }
    if (existing?.pending === 'create') {
      const marker = await json(await jira(route`/rest/api/3/issue/${candidate.id}/properties/${propertyKey}`),
        'This issue does not match the pending Kased creation');
      if (marker.value?.reservation !== existing.reservation) throw Error('This issue does not match the pending Kased creation.');
    } else if (existing?.pending === 'link') {
      if (existing.candidate !== candidate.id) throw Error('Resume the pending link with the same Jira issue.');
    } else {
      await kvs.set(key, { pending: 'link', candidate: candidate.id }, { keyPolicy: 'FAIL_IF_EXISTS' });
    }
    return attach(scope, fingerprint, candidate);
  }

  if (existing) throw Error('An issue operation is pending. Enter the matching Jira issue key to recover it.');
  if (typeof issueType !== 'string' || !numeric.test(issueType)) throw Error('Choose a Jira issue type.');
  const reservation = createHash('sha256').update(key).digest('hex');
  await kvs.set(key, { pending: 'create', reservation }, { keyPolicy: 'FAIL_IF_EXISTS' });
  const description = [finding.evidence, 'Build ' + finding.revision, finding.source].filter(Boolean).join('\n');
  const options = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        project: { id: scope.projectId }, issuetype: { id: issueType }, summary: finding.title,
        fixVersions: [{ id: scope.versionId }],
        description: { type: 'doc', version: 1, content: description.split('\n').filter(Boolean).map(text =>
          ({ type: 'paragraph', content: [{ type: 'text', text }] })) },
      },
      properties: [{ key: propertyKey, value: { reservation } }],
    }),
  };
  const response = await jira(route`/rest/api/3/issue`, options);
  if ([400, 401, 403, 404, 422].includes(response.status)) await kvs.delete(key);
  const created = await json(response, 'Could not create the Jira issue. Check the Jira issue configuration or recover the pending issue by key');
  return attach(scope, fingerprint, created);
});

resolver.define('evidence', async ({ context }) => {
  const projectId = await project(context);
  const issueId = context.extension?.issue?.id;
  const [current, projectVersions] = await Promise.all([
    issue(projectId, issueId),
    versions(projectId).catch(() => []),
  ]);
  const versionNames = new Map(projectVersions.map(v => [v.id, v.name]));
  const records = await values('issue:' + projectId + ':' + current.id + ':');
  const result = [];
  for (const record of records) {
    const scope = { projectId, versionId: record.versionId, prefix: 'audit:' + projectId + ':' + record.versionId + ':' };
    const link = await kvs.get(linkKey(scope, record.fingerprint));
    if (link?.issueId !== current.id) continue;
    const state = releaseState(await values(scope.prefix));
    const finding = state.findings.find(row => row.fingerprint === record.fingerprint);
    if (finding) result.push({ ...finding, versionId: record.versionId,
      versionName: versionNames.get(record.versionId) ?? record.versionId,
      blocked: state.blockers.some(row => row.fingerprint === record.fingerprint) });
  }
  return { status: current.fields.status.name, findings: result };
});

export const handler = resolver.getDefinitions();
