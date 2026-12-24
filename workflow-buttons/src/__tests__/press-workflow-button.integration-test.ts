import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getApiKey } from 'src/__tests__/utils/api-key';
import {
  destroyButtonPresses,
  findButtonPresses,
} from 'src/__tests__/utils/button-presses';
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
import {
  createWorkflowButton,
  destroyWorkflowButton,
} from 'src/__tests__/utils/workflow-buttons';
import {
  activateWorkflow,
  createButtonWorkflow,
  createRecordWatchingWorkflow,
  deactivateWorkflow,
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

describe('Press a Workflow button no active workflow listens to', () => {
  it('refuses the press as not connected, sends no event and saves the press', async () => {
    const recordId = await createTestRecord(
      {
        objectNameSingular: 'opportunity',
        data: { name: uniqueTestName('Watched deal') },
      },
      cleanup,
    );
    const pressWatcherWorkflowId = await createRecordWatchingWorkflow(
      { name: uniqueTestName('Press watcher workflow'), recordId },
      cleanup,
    );
    const unfinishedButtonId = await createWorkflowButton(
      { name: uniqueTestName('Unfinished'), targetObject: 'OPPORTUNITY' },
      cleanup,
    );
    const token = await signIn(TEST_USERS.firstMember);

    const { status, body } = await pressWorkflowButton(
      token,
      unfinishedButtonId,
      recordId,
    );

    expect(status).toBe(200);
    expect(body).toEqual({ outcome: 'REFUSED', reason: 'NOT_CONNECTED' });
    expect(
      (await findButtonPresses({ workflowButtonId: unfinishedButtonId })).map(
        ({ recordId, outcome, refusalReason }) => ({
          recordId,
          outcome,
          refusalReason,
        }),
      ),
    ).toEqual([
      { recordId, outcome: 'REFUSED', refusalReason: 'NOT_CONNECTED' },
    ]);

    // A later connected press gives the refused one time to show up if it had been sent
    await pressWorkflowButton(token, sendQuoteButtonId, recordId);

    const runs = await waitForWorkflowRuns(pressWatcherWorkflowId);

    expect(runs.map((run) => run.triggerProperties?.workflowButtonId)).toEqual([
      sendQuoteButtonId,
    ]);
  });

  it('refuses a press on an inactive button as not connected, even with a listening workflow, and sends no event', async () => {
    const recordId = await createTestRecord(
      {
        objectNameSingular: 'opportunity',
        data: { name: uniqueTestName('Inactive button deal') },
      },
      cleanup,
    );
    const pressWatcherWorkflowId = await createRecordWatchingWorkflow(
      { name: uniqueTestName('Inactive press watcher workflow'), recordId },
      cleanup,
    );
    const inactiveButtonId = await createWorkflowButton(
      {
        name: uniqueTestName('Retired'),
        targetObject: 'OPPORTUNITY',
        isActive: false,
      },
      cleanup,
    );

    await createButtonWorkflow(
      {
        name: uniqueTestName('Retired workflow'),
        workflowButtonId: inactiveButtonId,
      },
      cleanup,
    );

    const token = await signIn(TEST_USERS.firstMember);
    const { body } = await pressWorkflowButton(
      token,
      inactiveButtonId,
      recordId,
    );

    expect(body).toEqual({ outcome: 'REFUSED', reason: 'NOT_CONNECTED' });
    expect(
      (await findButtonPresses({ workflowButtonId: inactiveButtonId })).map(
        ({ outcome, refusalReason }) => ({ outcome, refusalReason }),
      ),
    ).toEqual([{ outcome: 'REFUSED', refusalReason: 'NOT_CONNECTED' }]);

    await pressWorkflowButton(token, sendQuoteButtonId, recordId);

    const runs = await waitForWorkflowRuns(pressWatcherWorkflowId);

    expect(runs.map((run) => run.triggerProperties?.workflowButtonId)).toEqual([
      sendQuoteButtonId,
    ]);
  });

  it('refuses a press on a deleted button that a workflow still listens to as not connected', async () => {
    const recordId = await createTestRecord(
      {
        objectNameSingular: 'opportunity',
        data: { name: uniqueTestName('Deleted button deal') },
      },
      cleanup,
    );

    cleanup.add(() => destroyButtonPresses({ recordId }));

    const deletedButtonId = await createWorkflowButton(
      { name: uniqueTestName('Deleted'), targetObject: 'OPPORTUNITY' },
      cleanup,
    );

    await createButtonWorkflow(
      {
        name: uniqueTestName('Deleted button workflow'),
        workflowButtonId: deletedButtonId,
      },
      cleanup,
    );
    await destroyWorkflowButton(deletedButtonId);

    const { body } = await pressWorkflowButton(
      await signIn(TEST_USERS.firstMember),
      deletedButtonId,
      recordId,
    );

    expect(body).toEqual({ outcome: 'REFUSED', reason: 'NOT_CONNECTED' });
    expect(
      (await findButtonPresses({ recordId })).map(
        ({ workflowButtonId, outcome, refusalReason }) => ({
          workflowButtonId,
          outcome,
          refusalReason,
        }),
      ),
    ).toEqual([
      {
        workflowButtonId: null,
        outcome: 'REFUSED',
        refusalReason: 'NOT_CONNECTED',
      },
    ]);
  });

  it('starts a button once a listening workflow is activated, until the last one is deactivated', async () => {
    const followUpButtonId = await createWorkflowButton(
      { name: uniqueTestName('Follow up'), targetObject: 'OPPORTUNITY' },
      cleanup,
    );
    const followUpWorkflowId = await createButtonWorkflow(
      {
        name: uniqueTestName('Follow up workflow'),
        workflowButtonId: followUpButtonId,
        isActive: false,
      },
      cleanup,
    );
    const token = await signIn(TEST_USERS.firstMember);

    expect(
      (await pressWorkflowButton(token, followUpButtonId, opportunityId)).body,
    ).toEqual({ outcome: 'REFUSED', reason: 'NOT_CONNECTED' });

    await activateWorkflow(followUpWorkflowId);

    expect(
      (await pressWorkflowButton(token, followUpButtonId, opportunityId)).body,
    ).toEqual({ outcome: 'STARTED' });
    expect(await waitForWorkflowRuns(followUpWorkflowId)).toHaveLength(1);

    await deactivateWorkflow(followUpWorkflowId);

    expect(
      (await pressWorkflowButton(token, followUpButtonId, opportunityId)).body,
    ).toEqual({ outcome: 'REFUSED', reason: 'NOT_CONNECTED' });
  });
});
