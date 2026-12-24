import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { findButtonPresses } from 'src/__tests__/utils/button-presses';
import { createCleanup } from 'src/__tests__/utils/cleanup';
import { createTestRecord } from 'src/__tests__/utils/records';
import { assignRole, createTestRole } from 'src/__tests__/utils/roles';
import { callRoute } from 'src/__tests__/utils/routes';
import { signIn, TEST_USERS } from 'src/__tests__/utils/test-users';
import { uniqueTestName } from 'src/__tests__/utils/unique-test-name';
import { createWorkflowButton } from 'src/__tests__/utils/workflow-buttons';
import {
  createButtonWorkflow,
  waitForWorkflowRuns,
} from 'src/__tests__/utils/workflows';
import { USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY } from 'src/constants/use-workflow-buttons-permission-flag-key';

type PressAnswer =
  { outcome: 'STARTED' } | { outcome: 'REFUSED'; reason: string };

const pressWorkflowButton = async (
  workflowButtonId: string,
  recordIds: string[],
) =>
  callRoute<PressAnswer>('/workflow-buttons/press', {
    token: await signIn(TEST_USERS.firstMember),
    body: { workflowButtonId, recordIds },
  });

const cleanup = createCleanup();

let opportunityIds: string[];
let sendQuoteButtonId: string;
let sendQuoteWorkflowIds: string[];

beforeAll(async () => {
  const buttonUserRoleId = await createTestRole(
    {
      label: uniqueTestName('Button user'),
      permissionFlagKeys: [USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY],
    },
    cleanup,
  );

  await assignRole(TEST_USERS.firstMember, buttonUserRoleId, cleanup);

  opportunityIds = [];
  for (const dealName of ['First deal', 'Second deal', 'Third deal']) {
    opportunityIds.push(
      await createTestRecord(
        {
          objectNameSingular: 'opportunity',
          data: { name: uniqueTestName(dealName) },
        },
        cleanup,
      ),
    );
  }

  sendQuoteButtonId = await createWorkflowButton(
    { name: uniqueTestName('Send quote'), targetObject: 'OPPORTUNITY' },
    cleanup,
  );
  sendQuoteWorkflowIds = [
    await createButtonWorkflow(
      {
        name: uniqueTestName('Send quote workflow'),
        workflowButtonId: sendQuoteButtonId,
      },
      cleanup,
    ),
    await createButtonWorkflow(
      {
        name: uniqueTestName('Log quote workflow'),
        workflowButtonId: sendQuoteButtonId,
      },
      cleanup,
    ),
  ];
});

afterAll(async () => {
  await cleanup.run();
});

describe('Press a Workflow button on several records', () => {
  it('starts one run per record for every listening workflow and saves one started press per record', async () => {
    const { status, body } = await pressWorkflowButton(
      sendQuoteButtonId,
      opportunityIds,
    );

    expect(status).toBe(200);
    expect(body).toEqual({ outcome: 'STARTED' });

    for (const workflowId of sendQuoteWorkflowIds) {
      const runs = await waitForWorkflowRuns(workflowId, {
        count: opportunityIds.length,
      });

      expect(runs.map((run) => run.triggerProperties?.recordId).sort()).toEqual(
        [...opportunityIds].sort(),
      );
    }

    const buttonPresses = await findButtonPresses({
      workflowButtonId: sendQuoteButtonId,
    });

    expect(
      buttonPresses.map(({ recordId, outcome }) => ({ recordId, outcome })),
    ).toEqual(
      expect.arrayContaining(
        opportunityIds.map((recordId) => ({ recordId, outcome: 'STARTED' })),
      ),
    );
    expect(buttonPresses).toHaveLength(opportunityIds.length);
  });

  it('sends one event and saves one press per distinct record when record ids repeat', async () => {
    const repeatButtonId = await createWorkflowButton(
      { name: uniqueTestName('Repeat'), targetObject: 'OPPORTUNITY' },
      cleanup,
    );
    const repeatWorkflowId = await createButtonWorkflow(
      {
        name: uniqueTestName('Repeat workflow'),
        workflowButtonId: repeatButtonId,
      },
      cleanup,
    );
    const [firstId, secondId, thirdId] = opportunityIds;

    const { body } = await pressWorkflowButton(repeatButtonId, [
      firstId,
      firstId,
      secondId,
      firstId,
    ]);

    expect(body).toEqual({ outcome: 'STARTED' });
    expect(
      (await findButtonPresses({ workflowButtonId: repeatButtonId }))
        .map(({ recordId }) => recordId)
        .sort(),
    ).toEqual([firstId, secondId].sort());

    // A later press gives the repeated events time to show up if they had been sent
    await pressWorkflowButton(repeatButtonId, [thirdId]);

    const runs = await waitForWorkflowRuns(repeatWorkflowId, { count: 3 });

    expect(runs.map((run) => run.triggerProperties?.recordId).sort()).toEqual(
      [firstId, secondId, thirdId].sort(),
    );
  });

  it('refuses a press on more than 50 records before sending anything', async () => {
    const overCapButtonId = await createWorkflowButton(
      { name: uniqueTestName('Over cap'), targetObject: 'OPPORTUNITY' },
      cleanup,
    );
    const overCapWorkflowId = await createButtonWorkflow(
      {
        name: uniqueTestName('Over cap workflow'),
        workflowButtonId: overCapButtonId,
      },
      cleanup,
    );
    const recordIds = [
      ...opportunityIds,
      ...Array.from({ length: 51 - opportunityIds.length }, () =>
        crypto.randomUUID(),
      ),
    ];

    const { body } = await pressWorkflowButton(overCapButtonId, recordIds);

    expect(body).toEqual({ outcome: 'REFUSED', reason: 'OVER_CAP' });

    const buttonPresses = await findButtonPresses({
      workflowButtonId: overCapButtonId,
    });

    expect(
      buttonPresses.map(({ outcome, refusalReason }) => ({
        outcome,
        refusalReason,
      })),
    ).toEqual(
      Array(51).fill({ outcome: 'REFUSED', refusalReason: 'OVER_CAP' }),
    );

    // A later permitted press gives the refused one time to show up if it had been sent
    await pressWorkflowButton(overCapButtonId, [opportunityIds[0]]);

    expect(await waitForWorkflowRuns(overCapWorkflowId)).toHaveLength(1);
  });

  it('rejects a press naming more than 500 records without saving anything', async () => {
    const floodedButtonId = await createWorkflowButton(
      { name: uniqueTestName('Flooded'), targetObject: 'OPPORTUNITY' },
      cleanup,
    );
    const recordIds = Array.from({ length: 501 }, () => crypto.randomUUID());

    const { status } = await pressWorkflowButton(floodedButtonId, recordIds);

    expect(status).toBe(400);
    expect(
      await findButtonPresses({ workflowButtonId: floodedButtonId }),
    ).toEqual([]);
  });
});
