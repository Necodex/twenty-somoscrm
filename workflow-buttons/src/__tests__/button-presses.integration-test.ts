import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { findButtonPresses } from 'src/__tests__/utils/button-presses';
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
import { createButtonWorkflow } from 'src/__tests__/utils/workflows';
import { USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY } from 'src/constants/use-workflow-buttons-permission-flag-key';

const cleanup = createCleanup();

const sendQuoteButtonName = uniqueTestName('Send quote');

let opportunityId: string;
let sendQuoteButtonId: string;
let pressStartedAt: Date;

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

    const buttonPresses = await findButtonPresses(sendQuoteButtonId);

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
});
