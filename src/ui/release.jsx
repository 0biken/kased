import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Badge, Button, Heading, Inline, Label, Link, SectionMessage, Select, Spinner, Stack, Text, TextArea, Textfield } from '@forge/react';
import { invoke } from '@forge/bridge';

const verdicts = { pass: 'Pass', fail: 'Fail', partial: 'Partial', unavailable: 'Unavailable' };

function ReleasePage() {
  const [choices, setChoices] = useState(null);
  const [version, setVersion] = useState('');
  const [issueType, setIssueType] = useState('');
  const [snapshot, setSnapshot] = useState(null);
  const [input, setInput] = useState('');
  const [issueKeys, setIssueKeys] = useState({});
  const [links, setLinks] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    invoke('versions').then(setChoices).catch(error => setMessage({ error: error.message }));
  }, []);

  async function run(action) {
    setBusy(true);
    setMessage(null);
    try { await action(); }
    catch (error) { setMessage({ error: error.message }); }
    finally { setBusy(false); }
  }

  async function select(option) {
    if (!option) return;
    setVersion(option.value);
    setSnapshot(null);
    setLinks({});
    setIssueKeys({});
    await run(async () => setSnapshot(await invoke('release', { versionId: option.value })));
  }

  async function importReport() {
    await run(async () => {
      const result = await invoke('import', { versionId: version, raw: input });
      setSnapshot(await invoke('release', { versionId: version }));
      setInput('');
      setMessage({ success: result === 'unchanged' ? 'This audit is already in the release history.' : 'Audit imported.' });
    });
  }

  async function remediate(fingerprint) {
    await run(async () => {
      const record = await invoke('remediate', { versionId: version, fingerprint, issueType, issueKey: issueKeys[fingerprint]?.trim().toUpperCase() });
      setLinks(old => ({ ...old, [fingerprint]: record.issueKey }));
    });
  }

  return <Stack space="space.300">
    <Heading as="h1">Release evidence</Heading>
    {message && <SectionMessage appearance={message.error ? 'error' : 'success'}>
      <Text>{message.error || message.success}</Text>
    </SectionMessage>}
    {!choices && !message && <Spinner label="Loading Jira versions" />}
    {choices?.versions.length === 0 && <SectionMessage><Text>Create a Jira version in this project to start.</Text></SectionMessage>}
    {!!choices?.versions.length && <Stack space="space.100">
      <Label labelFor="release">Jira version</Label>
      <Select inputId="release" options={choices.versions.map(row => ({ label: row.name, value: row.id }))}
        onChange={select} isDisabled={busy} />
    </Stack>}
    {busy && <Spinner label="Updating release evidence" />}
    {snapshot && <Stack space="space.300">
      {snapshot.latest ? <Stack space="space.100">
        <Heading as="h2">Release readiness</Heading>
        <Heading as="h3">{snapshot.blockers.length ? 'Blocked' : snapshot.latest.verdict === 'pass' ? 'Ready' : 'Needs review'}</Heading>
        <Inline space="space.100"><Badge>{'Latest audit · ' + verdicts[snapshot.latest.verdict]}</Badge>
          <Text>Build {snapshot.latest.revision} · {snapshot.latest.coverage} coverage</Text></Inline>
        <Text>Audit {snapshot.latest.auditId} · {snapshot.latest.completedAt}
          {snapshot.latest.policyVersion ? ' · Policy ' + snapshot.latest.policyVersion : ''}</Text>
        <Text>{snapshot.blockers.length} unresolved {snapshot.blockers.length === 1 ? 'blocker' : 'blockers'}</Text>
      </Stack> : <Text>Import a completed QA audit to see evidence for this version.</Text>}
      {!!snapshot.blockers.length && <Stack space="space.200">
        <Heading as="h2">Release blockers</Heading>
        {!!choices.issueTypes.length && <Stack space="space.100">
          <Label labelFor="issue-type">Issue type for new Jira issues</Label>
          <Select inputId="issue-type" options={choices.issueTypes.map(row => ({ label: row.name, value: row.id }))}
            onChange={option => setIssueType(option?.value ?? '')} isDisabled={busy} />
        </Stack>}
        {snapshot.blockers.map((row, index) => <Stack key={row.fingerprint} space="space.100">
          <Heading as="h3">{row.title}</Heading>
          <Text>{row.evidence}</Text>
          {row.source && <Text>{row.source}</Text>}
          {(links[row.fingerprint] || snapshot.links?.[row.fingerprint]) ?
            <Link href={'/browse/' + (links[row.fingerprint] || snapshot.links[row.fingerprint])}>{links[row.fingerprint] || snapshot.links[row.fingerprint]}</Link> :
            <Stack space="space.100">
              <Label labelFor={'issue-' + index}>Existing issue key (optional)</Label>
              <Textfield id={'issue-' + index} value={issueKeys[row.fingerprint] || ''}
                onChange={event => setIssueKeys(old => ({ ...old, [row.fingerprint]: event.target.value }))} />
              <Button isDisabled={busy || (!issueType && !issueKeys[row.fingerprint]?.trim())}
                onClick={() => remediate(row.fingerprint)}>
                {issueKeys[row.fingerprint]?.trim() ? 'Link Jira issue' : 'Create Jira issue'}
              </Button>
            </Stack>}
        </Stack>)}
      </Stack>}
      {!!snapshot.history.length && <Stack space="space.100">
        <Heading as="h2">Audit history</Heading>
        {snapshot.history.map(row => <Text key={row.auditId}>{row.completedAt} · {row.revision} · {verdicts[row.verdict]} · {row.coverage} coverage</Text>)}
      </Stack>}
      <Stack space="space.100">
        <Heading as="h2">Import audit</Heading>
        <Label labelFor="audit-json">Kased audit JSON</Label>
        <TextArea id="audit-json" value={input} onChange={event => setInput(event.target.value)} />
        <Button appearance="primary" onClick={importReport} isDisabled={busy || !input.trim()}>Import audit</Button>
      </Stack>
    </Stack>}
  </Stack>;
}

ForgeReconciler.render(<ReleasePage />);
