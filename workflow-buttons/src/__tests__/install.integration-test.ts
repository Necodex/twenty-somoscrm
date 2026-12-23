import { describe, expect, it } from 'vitest';

import { requestGraphql } from 'src/__tests__/utils/graphql';
import { signIn, TEST_USERS } from 'src/__tests__/utils/test-users';
import { USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY } from 'src/constants/use-workflow-buttons-permission-flag-key';

const requestMetadataAsAdmin = async <TData>(query: string) =>
  requestGraphql<TData>({
    endpoint: 'metadata',
    token: await signIn(TEST_USERS.admin),
    query,
  });

describe('Install', () => {
  it('installs into the workspace Custom application', async () => {
    const { currentWorkspace } = await requestMetadataAsAdmin<{
      currentWorkspace: { workspaceCustomApplication: { name: string } };
    }>('{ currentWorkspace { workspaceCustomApplication { name } } }');

    expect(currentWorkspace.workspaceCustomApplication.name).toBe(
      'Workflow buttons',
    );
  });

  it('offers Use workflow buttons in role settings', async () => {
    const { getPermissionFlags } = await requestMetadataAsAdmin<{
      getPermissionFlags: { key: string; label: string; permissionType: string }[];
    }>('{ getPermissionFlags { key label permissionType } }');

    expect(getPermissionFlags).toContainEqual({
      key: USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY,
      label: 'Use workflow buttons',
      permissionType: 'settings',
    });
  });

  it('leaves Use workflow buttons off for the seeded roles', async () => {
    const { getRoles } = await requestMetadataAsAdmin<{
      getRoles: { label: string; permissionFlags: { flag: string }[] }[];
    }>('{ getRoles { label permissionFlags { flag } } }');

    const rolesHoldingFlag = getRoles
      .filter(({ permissionFlags }) =>
        permissionFlags.some(
          ({ flag }) => flag === USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY,
        ),
      )
      .map(({ label }) => label);

    expect(rolesHoldingFlag).toEqual([]);
  });
});
