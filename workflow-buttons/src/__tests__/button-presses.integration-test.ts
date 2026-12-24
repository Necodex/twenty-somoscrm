import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getApiKey } from 'src/__tests__/utils/api-key';
import {
  destroyButtonPresses,
  findButtonPresses,
} from 'src/__tests__/utils/button-presses';
import { createCleanup } from 'src/__tests__/utils/cleanup';
import { createTestRecord } from 'src/__tests__/utils/records';
import {
  assignRole,
  createTestRole,
  setObjectPermissions,
} from 'src/__tests__/utils/roles';
import { callRoute } from 'src/__tests__/utils/routes';
import {
  findWorkspaceMemberIdOrThrow,
  signIn,
  TEST_USERS,
} from 'src/__tests__/utils/test-users';
import { uniqueTestName } from 'src/__tests__/utils/unique-test-name';
import {
  createWorkflowButton,
  destroyWorkflowButton,
} from 'src/__tests__/utils/workflow-buttons';
import { createButtonWorkflow } from 'src/__tests__/utils/workflows';
import { USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY } from 'src/constants/use-workflow-buttons-permission-flag-key';
import { requestGraphql } from 'src/logic-functions/utils/request-graphql';

const cleanup = createCleanup();

const sendQuoteButtonName = uniqueTestName('Send quote');

let opportunityId: string;
let sendQuoteButtonId: string;
let archiveButtonId: string;
let pressStartedAt: Date;

beforeAll(async () => {
  const buttonUserRoleId = await createTestRole(
    {
      label: uniqueTestName('Button user'),
      permissionFlagKeys: [USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY],
    },
    cleanup,
  );

  // Admin setup from the README
  await setObjectPermissions(buttonUserRoleId, 'workflowButton', {
    canReadObjectRecords: true,
    canUpdateObjectRecords: false,
    canSoftDeleteObjectRecords: false,
    canDestroyObjectRecords: false,
  });
  await setObjectPermissions(buttonUserRoleId, 'buttonPress', {
    canReadObjectRecords: false,
    canUpdateObjectRecords: false,
    canSoftDeleteObjectRecords: false,
    canDestroyObjectRecords: false,
  });
  await assignRole(TEST_USERS.firstMember, buttonUserRoleId, cleanup);

  opportunityId = await createTestRecord(
    {
      objectNameSingular: 'opportunity',
      data: { name: uniqueTestName('Big deal') },
    },
    cleanup,
  );
  sendQuoteButtonId = await createWorkflowButton(
    { name: sendQuoteButtonName, targetObject: 'OPPORTUNITY' },
    cleanup,
  );
  await createButtonWorkflow(
    {
      name: uniqueTestName('Send quote workflow'),
      workflowButtonId: sendQuoteButtonId,
    },
    cleanup,
  );
  archiveButtonId = await createWorkflowButton(
    { name: uniqueTestName('Archive'), targetObject: 'OPPORTUNITY' },
    cleanup,
  );
  await createButtonWorkflow(
    {
      name: uniqueTestName('Archive workflow'),
      workflowButtonId: archiveButtonId,
    },
    cleanup,
  );
});

afterAll(async () => {
  await cleanup.run();
});

const pressWorkflowButton = async (
  email: (typeof TEST_USERS)[keyof typeof TEST_USERS],
  workflowButtonId: string,
  recordId: string,
) =>
  callRoute('/workflow-buttons/press', {
    token: await signIn(email),
    body: { workflowButtonId, recordIds: [recordId] },
  });

describe('Button presses', () => {
  it('saves a started press with the button, the record, the presser and when', async () => {
    pressStartedAt = new Date();

    await pressWorkflowButton(
      TEST_USERS.firstMember,
      sendQuoteButtonId,
      opportunityId,
    );

    const buttonPresses = await findButtonPresses({
      workflowButtonId: sendQuoteButtonId,
    });

    expect(buttonPresses).toHaveLength(1);
    expect(buttonPresses[0]).toMatchObject({
      name: sendQuoteButtonName,
      workflowButtonId: sendQuoteButtonId,
      recordId: opportunityId,
      presserId: await findWorkspaceMemberIdOrThrow(TEST_USERS.firstMember),
      outcome: 'STARTED',
      refusalReason: null,
    });
    expect(
      new Date(buttonPresses[0].pressedAt).getTime(),
    ).toBeGreaterThanOrEqual(pressStartedAt.getTime() - 1000);
  });

  it('saves a press refused for lack of permission with its reason', async () => {
    await pressWorkflowButton(
      TEST_USERS.secondMember,
      archiveButtonId,
      opportunityId,
    );

    expect(
      await findButtonPresses({ workflowButtonId: archiveButtonId }),
    ).toEqual([
      expect.objectContaining({
        workflowButtonId: archiveButtonId,
        recordId: opportunityId,
        presserId: await findWorkspaceMemberIdOrThrow(TEST_USERS.secondMember),
        outcome: 'REFUSED',
        refusalReason: 'NO_PERMISSION',
      }),
    ]);
  });

  it('hides Button presses from a Button user whose role is set up as the README says', async () => {
    await expect(
      requestGraphql({
        endpoint: 'graphql',
        token: await signIn(TEST_USERS.firstMember),
        query: '{ buttonPresses { totalCount } }',
      }),
    ).rejects.toThrow(/FORBIDDEN/);
  });

  it('keeps the presses of a destroyed Workflow button', async () => {
    const retiredButtonName = uniqueTestName('Retired');
    const retiredButtonId = await createWorkflowButton(
      { name: retiredButtonName, targetObject: 'OPPORTUNITY' },
      cleanup,
    );
    const taskId = await createTestRecord(
      { objectNameSingular: 'task', data: { title: uniqueTestName('Call') } },
      cleanup,
    );

    cleanup.add(() => destroyButtonPresses({ recordId: taskId }));

    await pressWorkflowButton(TEST_USERS.secondMember, retiredButtonId, taskId);
    await destroyWorkflowButton(retiredButtonId);

    expect(await findButtonPresses({ recordId: taskId })).toEqual([
      expect.objectContaining({
        name: retiredButtonName,
        workflowButtonId: null,
        outcome: 'REFUSED',
      }),
    ]);
  });

  describe.each([
    ['an admin', () => signIn(TEST_USERS.admin)],
    ['a member', () => signIn(TEST_USERS.thirdMember)],
    ['an API key', async () => getApiKey()],
  ])('as %s', (_caller, getToken) => {
    const requestAsCaller = async (
      query: string,
      variables: Record<string, unknown>,
    ) =>
      requestGraphql({
        endpoint: 'graphql',
        token: await getToken(),
        query,
        variables,
      });

    it('cannot create a Button press', async () => {
      await expect(
        requestAsCaller(
          `mutation ($data: ButtonPressCreateInput!) { createButtonPress(data: $data) { id } }`,
          {
            data: {
              workflowButtonId: sendQuoteButtonId,
              recordId: opportunityId,
              outcome: 'STARTED',
            },
          },
        ),
      ).rejects.toThrow(/FORBIDDEN/);
    });

    it.each([
      [
        'edit',
        `mutation ($id: UUID!) { updateButtonPress(id: $id, data: { outcome: REFUSED }) { id } }`,
      ],
      ['delete', `mutation ($id: UUID!) { deleteButtonPress(id: $id) { id } }`],
      [
        'destroy',
        `mutation ($id: UUID!) { destroyButtonPress(id: $id) { id } }`,
      ],
    ])('cannot %s a Button press', async (_action, mutation) => {
      const [buttonPress] = await findButtonPresses({
        workflowButtonId: sendQuoteButtonId,
      });

      await expect(
        requestAsCaller(mutation, { id: buttonPress.id }),
      ).rejects.toThrow(/FORBIDDEN/);
      expect(
        await findButtonPresses({ workflowButtonId: sendQuoteButtonId }),
      ).toEqual([buttonPress]);
    });
  });
});
