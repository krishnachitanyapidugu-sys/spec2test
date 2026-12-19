import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, Code, Form, FormFooter, FormSection, Heading, Label, Link, List, ListItem, SectionMessage, Select, Spinner, Stack, Text, Textfield, useForm,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const FRAMEWORKS = [
  { label: 'Jest', value: 'jest' },
  { label: 'Vitest', value: 'vitest' },
  { label: 'Playwright', value: 'playwright' },
];

const GATE_DOCS = 'https://github.com/krishnachitanyapidugu-sys/spec2test/blob/main/docs/MERGE-GATE.md';

function MergeGate() {
  const [url, setUrl] = useState('');
  const [state, setState] = useState('idle'); // idle | loading | shown | error

  const show = async () => {
    setState('loading');
    try {
      const res = await invoke('getGateUrl');
      setUrl(res.url || '');
      setState(res.ok ? 'shown' : 'error');
    } catch {
      setState('error');
    }
  };

  return (
    <Stack space="space.150">
      <Heading as="h2">Merge gate (optional)</Heading>
      <Text>Keeps a pull request red in Bitbucket until every acceptance criterion has a passing test.</Text>
      {state !== 'shown' && (
        <Button onClick={show} isDisabled={state === 'loading'}>
          {state === 'loading' ? 'Getting the URL' : 'Show merge gate URL'}
        </Button>
      )}
      {state === 'error' && (
        <SectionMessage appearance="error" title="Could not get the merge gate URL">
          <Text>Try again in a minute. If it keeps failing, reinstall Spec2Test on this site.</Text>
        </SectionMessage>
      )}
      {state === 'shown' && (
        <Stack space="space.100">
          <Label labelFor="gate-url">Merge gate URL for this site</Label>
          <Textfield id="gate-url" value={url} isReadOnly />
          <SectionMessage appearance="warning" title="Treat this URL like a password">
            <Text>Anyone who has it can report test results for your pull requests. Store it only as a secured variable.</Text>
          </SectionMessage>
          <List type="ordered">
            <ListItem>In Bitbucket, open Repository settings, then Repository variables.</ListItem>
            <ListItem>Add <Code>SPEC2TEST_GATE_URL</Code> with this URL as the value, and tick Secured.</ListItem>
            <ListItem>Add the pipeline files from the <Link href={GATE_DOCS} openNewTab>merge gate guide</Link> to your repository.</ListItem>
          </List>
        </Stack>
      )}
    </Stack>
  );
}

function App() {
  const [config, setConfig] = useState(null);
  const [saved, setSaved] = useState(false);
  const { handleSubmit, register, getFieldId } = useForm();

  useEffect(() => { invoke('getConfig').then(setConfig); }, []);
  if (!config) return <Spinner label="Loading settings" />;

  const onSubmit = async (data) => {
    const next = await invoke('saveConfig', { ...data, framework: data.framework?.value || data.framework });
    setConfig(next);
    setSaved(true);
  };

  return (
    <Stack space="space.200">
      <Text>Connect Spec2Test to the Bitbucket repository that holds your code and tests. Empty fields keep their saved value.</Text>
      {saved && <SectionMessage appearance="success" title="Settings saved" />}
      <Form onSubmit={handleSubmit(onSubmit)}>
        <FormSection>
          <Label labelFor={getFieldId('workspace')}>Bitbucket workspace</Label>
          <Textfield {...register('workspace')} defaultValue={config.workspace} placeholder="my-team" />
          <Label labelFor={getFieldId('repoSlug')}>Repository slug</Label>
          <Textfield {...register('repoSlug')} defaultValue={config.repoSlug} placeholder="shop-web" />
          <Label labelFor={getFieldId('token')}>Repository access token {config.hasToken ? '(saved, leave empty to keep)' : ''}</Label>
          <Textfield {...register('token')} type="password" placeholder="Needs Repositories: Read & Write, Pull requests: Read, Pipelines: Read" />
          <Label labelFor={getFieldId('testDir')}>Test folder (unit and API tests)</Label>
          <Textfield {...register('testDir')} defaultValue={config.testDir} />
          <Label labelFor={getFieldId('e2eDir')}>Browser test folder (Playwright)</Label>
          <Textfield {...register('e2eDir')} defaultValue={config.e2eDir} />
          <Label labelFor={getFieldId('framework')}>Test framework</Label>
          <Select {...register('framework')} options={FRAMEWORKS} defaultValue={FRAMEWORKS.find((f) => f.value === config.framework)} />
        </FormSection>
        <FormFooter>
          <Button appearance="primary" type="submit">Save</Button>
        </FormFooter>
      </Form>
      <MergeGate />
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
