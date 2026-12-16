import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Inline, Lozenge, ProgressBar, SectionMessage, Spinner, Stack, Text, Link, Button,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const LOZENGE = { passing: 'success', failing: 'removed', 'not-run': 'inprogress', missing: 'default' };
const LABEL = { passing: 'passing', failing: 'failing', 'not-run': 'not run yet', missing: 'no test' };
const NOTE = {
  running: () => 'Pipeline still running on the latest commit. Refresh when it finishes.',
  none: () => 'No pipeline has run on the latest commit yet.',
  'no-report': () => 'The pipeline published no test results, so pass/fail is unknown.',
  unavailable: (r) => `Pass/fail unknown: ${r.reason || 'could not read Bitbucket Pipelines'}.`,
};

function App() {
  const [state, setState] = useState({ loading: true });

  const load = () => {
    setState({ loading: true });
    invoke('getCoverage').then((res) => setState({ loading: false, ...res }));
  };
  useEffect(load, []);

  if (state.loading) return <Spinner label="Checking coverage" />;
  if (!state.ok) {
    return <SectionMessage appearance="warning" title="Spec2Test can't check this issue"><Text>{state.error}</Text></SectionMessage>;
  }

  const { coverage, pr, warnings = [] } = state;
  if (!coverage.total) {
    return (
      <SectionMessage appearance="information" title="No acceptance criteria found">
        <Text>Add an "Acceptance criteria" heading with a bullet list to the description.</Text>
      </SectionMessage>
    );
  }

  const allPass = coverage.passing === coverage.total;
  const run = coverage.run || {};
  return (
    <Stack space="space.150">
      <Inline space="space.100" alignBlock="center">
        <Text weight="bold">{coverage.passing} of {coverage.total} criteria passing</Text>
        <Lozenge appearance={coverage.failing ? 'removed' : allPass ? 'success' : 'moved'}>{coverage.verifiedPercent}%</Lozenge>
      </Inline>
      <ProgressBar value={coverage.verifiedPercent / 100} appearance={allPass ? 'success' : 'default'} />
      {coverage.criteria.map((c) => (
        <Box key={c.id}>
          <Inline space="space.100" alignBlock="start">
            <Lozenge appearance={LOZENGE[c.status]}>{LABEL[c.status]}</Lozenge>
            <Text><Text weight="bold">{c.id}</Text> {c.text}</Text>
          </Inline>
        </Box>
      ))}
      {(coverage.bugs || []).length > 0 && (
        <Stack space="space.050">
          <Text weight="bold">Linked bugs</Text>
          {coverage.bugs.map((b) => (
            <Inline key={b.key} space="space.100" alignBlock="start">
              <Lozenge appearance={b.covered ? 'success' : 'default'}>{b.covered ? 'regression test' : 'no test'}</Lozenge>
              <Text>{`${b.key} ${b.summary || ''}`}</Text>
            </Inline>
          ))}
        </Stack>
      )}
      {coverage.notRun > 0 && NOTE[run.state] && <Text>{NOTE[run.state](run)}</Text>}
      {warnings.length > 0 && (
        <SectionMessage appearance="warning" title={`${warnings.length} criteria may be hard to test`}>
          {warnings.map((w) => <Text key={w.id}>{`${w.id}: ${w.issues.join('; ')}`}</Text>)}
          <Text>Ask the Spec2Test agent: "Are this story's acceptance criteria testable?"</Text>
        </SectionMessage>
      )}
      <Inline space="space.200" alignBlock="center">
        {pr ? <Link href={pr.url} openNewTab>Pull request: {pr.branch}</Link> : <Text>No open pull request yet.</Text>}
        {pr?.source === 'teamwork-graph' && <Lozenge appearance="new">via Teamwork Graph</Lozenge>}
        {run.url && <Link href={run.url} openNewTab>Pipeline #{run.buildNumber}</Link>}
        <Button appearance="subtle" onClick={load}>Refresh</Button>
      </Inline>
      {coverage.missing > 0 && (
        <Text>Ask the Spec2Test agent in Rovo chat: "Write tests for this story".</Text>
      )}
      {coverage.failing > 0 && (
        <Text>A failing test means the code does not meet that criterion yet, or the test is wrong. Open the pipeline to see why.</Text>
      )}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
