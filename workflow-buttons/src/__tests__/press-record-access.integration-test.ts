import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { findButtonPresses } from 'src/__tests__/utils/button-presses';
import { createCleanup } from 'src/__tests__/utils/cleanup';
import { createTestRecord } from 'src/__tests__/utils/records';
import {
  assignRole,
  createTestRole,
  setObjectPermissions,
} from 'src/__tests__/utils/roles';
import { callRoute } from 'src/__tests__/utils/routes';
import {
  signIn,
  TEST_USERS,
  type TestUserEmail,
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

const pressWorkflowButton = async (
  presser: TestUserEmail,
  workflowButtonId: string,
  recordIds: string[],
) =>
  callRoute<PressAnswer>('/workflow-buttons/press', {
    token: await signIn(presser),
    body: { workflowButtonId, recordIds },
  });

const findRefusalReasons = async (workflowButtonId: string) =>
  (await findButtonPresses({ workflowButtonId })).map(
    ({ outcome, refusalReason }) => ({ outcome, refusalReason }),
  );

const cleanup = createCleanup();

const READABLE_BUTTON_USER = TEST_USERS.firstMember;
const BUTTON_USER_WITHOUT_OPPORTUNITIES = TEST_USERS.secondMember;

let opportunityId: string;

const createListenedButton = async (name: string) => {
  const workflowButtonId = await createWorkflowButton(
    { name: uniqueTestName(name), targetObject: 'OPPORTUNITY' },
    cleanup,
  );
  const workflowId = await createButtonWorkflow(
    { name: uniqueTestName(`${name} workflow`), workflowButtonId },
    cleanup,
  );

  return { workflowButtonId, workflowId };
};

beforeAll(async () => {
  const buttonUserRoleId = await createTestRole(
    {
      label: uniqueTestName('Button user'),
      permissionFlagKeys: [USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY],
    },
    cleanup,
  );
  const noOpportunitiesRoleId = await createTestRole(
    {
      label: uniqueTestName('Button user without opportunities'),
      permissionFlagKeys: [USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY],
    },
    cleanup,
  );

  await setObjectPermissions(noOpportunitiesRoleId, 'opportunity', {
    canReadObjectRecords: false,
    canUpdateObjectRecords: false,
    canSoftDeleteObjectRecords: false,
    canDestroyObjectRecords: false,
  });
  await assignRole(READABLE_BUTTON_USER, buttonUserRoleId, cleanup);
  await assignRole(
    BUTTON_USER_WITHOUT_OPPORTUNITIES,
    noOpportunitiesRoleId,
    cleanup,
  );

  opportunityId = await createTestRecord(
    {
      objectNameSingular: 'opportunity',
      data: { name: uniqueTestName('Big deal') },
    },
    cleanup,
  );
});

afterAll(async () => {
  await cleanup.run();
});

describe('Press a Workflow button on records the presser cannot read', () => {
  it('refuses a Button user who cannot read the record and sends no event', async () => {
    const { workflowButtonId, workflowId } =
      await createListenedButton('Send quote');

    const { status, body } = await pressWorkflowButton(
      BUTTON_USER_WITHOUT_OPPORTUNITIES,
      workflowButtonId,
      [opportunityId],
    );

    expect(status).toBe(200);
    expect(body).toEqual({ outcome: 'REFUSED', reason: 'UNREADABLE_RECORD' });
    expect(await findRefusalReasons(workflowButtonId)).toEqual([
      { outcome: 'REFUSED', refusalReason: 'UNREADABLE_RECORD' },
    ]);

    // A later permitted press gives the refused one time to show up if it had been sent
    await pressWorkflowButton(READABLE_BUTTON_USER, workflowButtonId, [
      opportunityId,
    ]);

    expect(await waitForWorkflowRuns(workflowId)).toHaveLength(1);
  });

  it('refuses the whole press when one of the records named cannot be read', async () => {
    const { workflowButtonId, workflowId } =
      await createListenedButton('Mark as won');
    const unreadableRecordId = crypto.randomUUID();

    const { body } = await pressWorkflowButton(
      READABLE_BUTTON_USER,
      workflowButtonId,
      [opportunityId, unreadableRecordId],
    );

    expect(body).toEqual({ outcome: 'REFUSED', reason: 'UNREADABLE_RECORD' });
    expect(await findRefusalReasons(workflowButtonId)).toEqual([
      { outcome: 'REFUSED', refusalReason: 'UNREADABLE_RECORD' },
      { outcome: 'REFUSED', refusalReason: 'UNREADABLE_RECORD' },
    ]);

    await pressWorkflowButton(READABLE_BUTTON_USER, workflowButtonId, [
      opportunityId,
    ]);

    const runs = await waitForWorkflowRuns(workflowId);

    expect(runs.map((run) => run.triggerProperties?.recordId)).toEqual([
      opportunityId,
    ]);
  });

  it('refuses a record of another object than the Workflow button targets', async () => {
    const { workflowButtonId } = await createListenedButton('Call back');
    const personId = await createTestRecord(
      {
        objectNameSingular: 'person',
        data: { name: { firstName: uniqueTestName('Ada') } },
      },
      cleanup,
    );

    const { body } = await pressWorkflowButton(
      READABLE_BUTTON_USER,
      workflowButtonId,
      [personId],
    );

    expect(body).toEqual({ outcome: 'REFUSED', reason: 'UNREADABLE_RECORD' });
  });
});
