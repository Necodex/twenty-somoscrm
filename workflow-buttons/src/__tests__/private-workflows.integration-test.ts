import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createCleanup } from 'src/__tests__/utils/cleanup';
import { createTestRecord } from 'src/__tests__/utils/records';
import { assignRole, createTestRole } from 'src/__tests__/utils/roles';
import { callRoute } from 'src/__tests__/utils/routes';
import { signIn, TEST_USERS } from 'src/__tests__/utils/test-users';
import { uniqueTestName } from 'src/__tests__/utils/unique-test-name';
import {
  createWorkflowButton,
  findConnectionStatus,
} from 'src/__tests__/utils/workflow-buttons';
import {
  createButtonWorkflow,
  waitForWorkflowRuns,
} from 'src/__tests__/utils/workflows';
import { USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY } from 'src/constants/use-workflow-buttons-permission-flag-key';

type ListAnswer = { answer: string; workflowButtons?: { id: string }[] };

const cleanup = createCleanup();

let token: string;
let opportunityId: string;

beforeAll(async () => {
  const buttonUserRoleId = await createTestRole(
    {
      label: uniqueTestName('Button user'),
      permissionFlagKeys: [USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY],
    },
    cleanup,
  );

  await assignRole(TEST_USERS.firstMember, buttonUserRoleId, cleanup);
  token = await signIn(TEST_USERS.firstMember);
  opportunityId = await createTestRecord(
    {
      objectNameSingular: 'opportunity',
      data: { name: uniqueTestName('Private deal') },
    },
    cleanup,
  );
});

afterAll(async () => {
  await cleanup.run();
});

describe('Private workflows listening to a Workflow button', () => {
  it('do not connect the button', async () => {
    const workflowButtonId = await createWorkflowButton(
      { name: uniqueTestName('Private only'), targetObject: 'OPPORTUNITY' },
      cleanup,
    );

    await createButtonWorkflow(
      {
        name: uniqueTestName('Private workflow'),
        workflowButtonId,
        isPrivate: true,
      },
      cleanup,
    );

    const { body: listed } = await callRoute<ListAnswer>(
      '/workflow-buttons/list',
      { token, body: { objectNameSingular: 'opportunity' } },
    );

    expect(listed.workflowButtons?.map(({ id }) => id) ?? []).not.toContain(
      workflowButtonId,
    );
    expect(await findConnectionStatus(workflowButtonId)).toBe('NOT_CONNECTED');

    const { body: pressed } = await callRoute('/workflow-buttons/press', {
      token,
      body: { workflowButtonId, recordIds: [opportunityId] },
    });

    expect(pressed).toEqual({ outcome: 'REFUSED', reason: 'NOT_CONNECTED' });
  });

  it('still run when a non-private workflow connects the button', async () => {
    const workflowButtonId = await createWorkflowButton(
      { name: uniqueTestName('Mixed'), targetObject: 'OPPORTUNITY' },
      cleanup,
    );
    const publicWorkflowId = await createButtonWorkflow(
      { name: uniqueTestName('Public workflow'), workflowButtonId },
      cleanup,
    );
    const privateWorkflowId = await createButtonWorkflow(
      {
        name: uniqueTestName('Private workflow'),
        workflowButtonId,
        isPrivate: true,
      },
      cleanup,
    );

    const { body } = await callRoute('/workflow-buttons/press', {
      token,
      body: { workflowButtonId, recordIds: [opportunityId] },
    });

    expect(body).toEqual({ outcome: 'STARTED' });
    expect(await waitForWorkflowRuns(publicWorkflowId)).toHaveLength(1);
    expect(await waitForWorkflowRuns(privateWorkflowId)).toHaveLength(1);
  });
});
