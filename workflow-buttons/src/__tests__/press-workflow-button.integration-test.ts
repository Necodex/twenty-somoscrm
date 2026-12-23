import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getApiKey } from 'src/__tests__/utils/api-key';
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
  findWorkflowRuns,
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
let otherButtonWorkflowId: string;
let markAsWonButtonId: string;
let markAsWonWorkflowIds: string[];
let archiveButtonId: string;
let archiveWorkflowId: string;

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
  otherButtonWorkflowId = await createButtonWorkflow(
    {
      name: uniqueTestName('Other button workflow'),
      workflowButtonId: await createWorkflowButton(
        { name: uniqueTestName('Other'), targetObject: 'OPPORTUNITY' },
        cleanup,
      ),
    },
    cleanup,
  );

  markAsWonButtonId = await createWorkflowButton(
    { name: uniqueTestName('Mark as won'), targetObject: 'OPPORTUNITY' },
    cleanup,
  );
  markAsWonWorkflowIds = [
    await createButtonWorkflow(
      {
        name: uniqueTestName('Mark as won workflow'),
        workflowButtonId: markAsWonButtonId,
      },
      cleanup,
    ),
    await createButtonWorkflow(
      {
        name: uniqueTestName('Notify the team workflow'),
        workflowButtonId: markAsWonButtonId,
      },
      cleanup,
    ),
  ];

  archiveButtonId = await createWorkflowButton(
    { name: uniqueTestName('Archive'), targetObject: 'OPPORTUNITY' },
    cleanup,
  );
  archiveWorkflowId = await createButtonWorkflow(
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
    expect(runs[0].actingWorkspaceMemberId).toBe(
      await findWorkspaceMemberIdOrThrow(TEST_USERS.admin),
    );
    expect(runs[0].triggerProperties).toEqual({
      workflowButtonId: sendQuoteButtonId,
      recordId: opportunityId,
      presserWorkspaceMemberId: await findWorkspaceMemberIdOrThrow(
        TEST_USERS.firstMember,
      ),
    });
  });

  it('does not start workflows listening to other buttons', async () => {
    await waitForWorkflowRuns(sendQuoteWorkflowId);

    expect(await findWorkflowRuns(otherButtonWorkflowId)).toEqual([]);
  });

  it('starts every workflow listening to the button', async () => {
    const { body } = await pressWorkflowButton(
      await signIn(TEST_USERS.firstMember),
      markAsWonButtonId,
      opportunityId,
    );

    expect(body).toEqual({ outcome: 'STARTED' });

    for (const workflowId of markAsWonWorkflowIds) {
      expect(await waitForWorkflowRuns(workflowId)).toHaveLength(1);
    }
  });

  it('refuses a person without Use workflow buttons and sends no event', async () => {
    const { status, body } = await pressWorkflowButton(
      await signIn(TEST_USERS.secondMember),
      archiveButtonId,
      opportunityId,
    );

    expect(status).toBe(200);
    expect(body).toEqual({ outcome: 'REFUSED', reason: 'NO_PERMISSION' });

    // A later permitted press gives the refused one time to show up if it had been sent
    await pressWorkflowButton(
      await signIn(TEST_USERS.firstMember),
      archiveButtonId,
      opportunityId,
    );

    const runs = await waitForWorkflowRuns(archiveWorkflowId);

    expect(
      runs.map((run) => run.triggerProperties?.presserWorkspaceMemberId),
    ).toEqual([await findWorkspaceMemberIdOrThrow(TEST_USERS.firstMember)]);
  });

  it('refuses calls made with an API key', async () => {
    const { status, body } = await pressWorkflowButton(
      getApiKey(),
      archiveButtonId,
      opportunityId,
    );

    expect(status).toBe(403);
    expect(body).not.toHaveProperty('outcome');
  });

  it.each([
    [
      'no Workflow button',
      { recordIds: ['b7a6f3e1-3c1d-4f8e-9a51-6c2d1e0f4a11'] },
    ],
    [
      'no records',
      {
        workflowButtonId: 'b7a6f3e1-3c1d-4f8e-9a51-6c2d1e0f4a11',
        recordIds: [],
      },
    ],
    [
      'a record id that is not a uuid',
      {
        workflowButtonId: 'b7a6f3e1-3c1d-4f8e-9a51-6c2d1e0f4a11',
        recordIds: ['42'],
      },
    ],
  ])('rejects a press with %s', async (_case, body) => {
    const { status } = await callRoute('/workflow-buttons/press', {
      token: await signIn(TEST_USERS.firstMember),
      body,
    });

    expect(status).toBe(400);
  });
});
