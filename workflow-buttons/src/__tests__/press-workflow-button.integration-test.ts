import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createCleanup } from 'src/__tests__/utils/cleanup';
import { createTestRecord } from 'src/__tests__/utils/records';
import { assignRole, createTestRole } from 'src/__tests__/utils/roles';
import { callRoute } from 'src/__tests__/utils/routes';
import {
  findWorkspaceMemberIdOrThrow,
  signIn,
  TEST_USERS,
} from 'src/__tests__/utils/test-users';
import { uniqueTestName } from 'src/__tests__/utils/unique-test-name';
import { createWorkflowButton } from 'src/__tests__/utils/workflow-buttons';
import {
  createButtonWorkflow,
  waitForWorkflowRuns,
} from 'src/__tests__/utils/workflows';
import { USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY } from 'src/constants/use-workflow-buttons-permission-flag-key';

type PressAnswer =
  { outcome: 'STARTED' } | { outcome: 'REFUSED'; reason: string };

const pressWorkflowButton = (
  token: string,
  workflowButtonId: string,
  recordId: string,
) =>
  callRoute<PressAnswer>('/workflow-buttons/press', {
    token,
    body: { workflowButtonId, recordIds: [recordId] },
  });

const cleanup = createCleanup();

let opportunityId: string;
let sendQuoteButtonId: string;
let sendQuoteWorkflowId: string;

beforeAll(async () => {
  const buttonUserRoleId = await createTestRole(
    {
      label: uniqueTestName('Button user'),
      permissionFlagKeys: [USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY],
    },
    cleanup,
  );

  await assignRole(TEST_USERS.firstMember, buttonUserRoleId, cleanup);

  opportunityId = await createTestRecord(
    {
      objectNameSingular: 'opportunity',
      data: { name: uniqueTestName('Big deal') },
    },
    cleanup,
  );
  sendQuoteButtonId = await createWorkflowButton(
    { name: uniqueTestName('Send quote'), targetObject: 'OPPORTUNITY' },
    cleanup,
  );
  sendQuoteWorkflowId = await createButtonWorkflow(
    {
      name: uniqueTestName('Send quote workflow'),
      workflowButtonId: sendQuoteButtonId,
    },
    cleanup,
  );
});

afterAll(async () => {
  await cleanup.run();
});

describe('Press a Workflow button', () => {
  it('starts the workflow listening to the button, with the button, the record and the presser', async () => {
    const { status, body } = await pressWorkflowButton(
      await signIn(TEST_USERS.firstMember),
      sendQuoteButtonId,
      opportunityId,
    );

    expect(status).toBe(200);
    expect(body).toEqual({ outcome: 'STARTED' });

    const runs = await waitForWorkflowRuns(sendQuoteWorkflowId);

    expect(runs).toHaveLength(1);
    expect(runs[0].status).toBe('COMPLETED');
    expect(runs[0].triggerProperties).toEqual({
      workflowButtonId: sendQuoteButtonId,
      recordId: opportunityId,
      presserWorkspaceMemberId: await findWorkspaceMemberIdOrThrow(
        TEST_USERS.firstMember,
      ),
    });
  });
});
