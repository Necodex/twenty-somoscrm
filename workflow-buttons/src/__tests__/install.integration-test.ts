import { describe, expect, it } from 'vitest';

import { signIn, TEST_USERS } from 'src/__tests__/utils/test-users';
import { USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY } from 'src/constants/use-workflow-buttons-permission-flag-key';
import { requestGraphql } from 'src/logic-functions/utils/request-graphql';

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
      getPermissionFlags: {
        key: string;
        label: string;
        permissionType: string;
      }[];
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

  it('declares the Workflow button pressed event with the button, the record and the presser', async () => {
    const { findManyEventMetadata } = await requestMetadataAsAdmin<{
      findManyEventMetadata: {
        label: string;
        schema: { properties: Record<string, unknown>; required?: string[] };
      }[];
    }>('{ findManyEventMetadata { label schema } }');

    const workflowButtonPressed = findManyEventMetadata.find(
      ({ label }) => label === 'Workflow button pressed',
    );

    expect(
      Object.keys(workflowButtonPressed?.schema.properties ?? {}).sort(),
    ).toEqual(['presserWorkspaceMemberId', 'recordId', 'workflowButtonId']);
    expect(workflowButtonPressed?.schema.required?.sort()).toEqual([
      'presserWorkspaceMemberId',
      'recordId',
      'workflowButtonId',
    ]);
  });
});
