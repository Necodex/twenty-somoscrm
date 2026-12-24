import { afterEach, describe, expect, it, vi } from 'vitest';

const importApplicationConfig = async () => {
  vi.resetModules();

  return (await import('src/application-config')).default;
};

describe('application config', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('installs as the Custom application whose id is given at build time', async () => {
    vi.stubEnv(
      'WORKFLOW_BUTTONS_APPLICATION_ID',
      'a3c2a4f0-5d2b-4b7e-9d8e-1f2a3b4c5d6e',
    );

    const applicationConfig = await importApplicationConfig();

    expect(applicationConfig.config.universalIdentifier).toBe(
      'a3c2a4f0-5d2b-4b7e-9d8e-1f2a3b4c5d6e',
    );
  });

  it('fails the build naming the variable when the id is missing', async () => {
    vi.stubEnv('WORKFLOW_BUTTONS_APPLICATION_ID', '');

    await expect(importApplicationConfig()).rejects.toThrow(
      'WORKFLOW_BUTTONS_APPLICATION_ID',
    );
  });
});
