import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, Form, FormFooter, FormSection, Label, SectionMessage, Select, Spinner, Stack, Text, Textfield, useForm,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const FRAMEWORKS = [
  { label: 'Jest', value: 'jest' },
  { label: 'Vitest', value: 'vitest' },
  { label: 'Playwright', value: 'playwright' },
];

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
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
