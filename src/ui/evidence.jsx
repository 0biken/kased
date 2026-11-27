import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Heading, Inline, Lozenge, SectionMessage, Spinner, Stack, Text } from '@forge/react';
import { invoke } from '@forge/bridge';

function EvidencePanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    invoke('evidence').then(setData).catch(result => setError(result.message));
  }, []);

  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Loading Kased evidence" />;
  return <Stack space="space.200">
    <Text>Jira status · {data.status}</Text>
    {!data.findings.length && <Text>No release findings are linked to this issue.</Text>}
    {data.findings.map(row => <Stack key={row.versionId + ':' + row.fingerprint} space="space.100">
      <Heading as="h3">{row.title}</Heading>
      <Inline space="space.100">
        <Lozenge appearance={row.blocked ? 'removed' : row.status === 'verified' ? 'success' : 'default'} isBold>
          {row.blocked ? 'Unresolved blocker' : row.status === 'verified' ? 'Verified' : 'Advisory'}
        </Lozenge>
      </Inline>
      <Text>Version {row.versionName || row.versionId} · Build {row.revision.slice(0, 12)} · {row.completedAt}</Text>
      <Text>{row.evidence}</Text>
      {row.source && <Text>{row.source}</Text>}
    </Stack>)}
  </Stack>;
}

ForgeReconciler.render(<EvidencePanel />);
