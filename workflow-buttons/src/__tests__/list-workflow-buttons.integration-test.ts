import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getApiKey } from 'src/__tests__/utils/api-key';
import { createCleanup } from 'src/__tests__/utils/cleanup';
import { assignRole, createTestRole } from 'src/__tests__/utils/roles';
import { callRoute } from 'src/__tests__/utils/routes';
import { signIn, TEST_USERS } from 'src/__tests__/utils/test-users';
import { uniqueTestName } from 'src/__tests__/utils/unique-test-name';
import {
  createWorkflowButton,
  findConnectionStatus,
} from 'src/__tests__/utils/workflow-buttons';
import {
  activateWorkflow,
  createButtonWorkflow,
  deactivateWorkflow,
} from 'src/__tests__/utils/workflows';
import { USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY } from 'src/constants/use-workflow-buttons-permission-flag-key';
import { requestGraphql } from 'src/logic-functions/utils/request-graphql';

type ListedWorkflowButton = {
  id: string;
  name: string;
  description: string | null;
};

type ListAnswer =
  | { answer: 'BUTTONS'; workflowButtons: ListedWorkflowButton[] }
  | { answer: 'NO_ACCESS' }
  | { answer: 'NONE' };

const listWorkflowButtons = (token: string, objectNameSingular: string) =>
  callRoute<ListAnswer>('/workflow-buttons/list', {
    token,
    body: { objectNameSingular },
  });

const cleanup = createCleanup();

let sendQuoteId: string;
let markAsWonId: string;
let archivedId: string;
let personButtonId: string;
let notConnectedId: string;

const connectWorkflow = (workflowButtonId: string, name: string) =>
  createButtonWorkflow(
    { name: uniqueTestName(`${name} workflow`), workflowButtonId },
    cleanup,
  );

const listedIdsOf = (answer: ListAnswer) =>
  answer.answer === 'BUTTONS'
    ? answer.workflowButtons.map((workflowButton) => workflowButton.id)
    : [];

beforeAll(async () => {
  const buttonUserRoleId = await createTestRole(
    {
      label: uniqueTestName('Button user'),
      permissionFlagKeys: [USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY],
    },
    cleanup,
  );

  await assignRole(TEST_USERS.firstMember, buttonUserRoleId, cleanup);

  sendQuoteId = await createWorkflowButton(
    {
      name: uniqueTestName('Send quote'),
      description: 'Emails the latest quote to the contact',
      targetObject: 'OPPORTUNITY',
    },
    cleanup,
  );
  await connectWorkflow(sendQuoteId, 'Send quote');
  markAsWonId = await createWorkflowButton(
    { name: uniqueTestName('Mark as won'), targetObject: 'OPPORTUNITY' },
    cleanup,
  );
  await connectWorkflow(markAsWonId, 'Mark as won');
  archivedId = await createWorkflowButton(
    {
      name: uniqueTestName('Archived'),
      targetObject: 'OPPORTUNITY',
      isActive: false,
    },
    cleanup,
  );
  await connectWorkflow(archivedId, 'Archived');
  personButtonId = await createWorkflowButton(
    { name: uniqueTestName('Welcome'), targetObject: 'PERSON' },
    cleanup,
  );
  await connectWorkflow(personButtonId, 'Welcome');
  notConnectedId = await createWorkflowButton(
    { name: uniqueTestName('Unfinished'), targetObject: 'OPPORTUNITY' },
    cleanup,
  );
  await createWorkflowButton(
    {
      name: uniqueTestName('Inactive task'),
      targetObject: 'TASK',
      isActive: false,
    },
    cleanup,
  );
});

afterAll(async () => {
  await cleanup.run();
});

const expectOnlyActiveOpportunityButtons = (answer: ListAnswer) => {
  expect(answer.answer).toBe('BUTTONS');

  const listedIds = listedIdsOf(answer);

  expect(listedIds).toEqual(expect.arrayContaining([sendQuoteId, markAsWonId]));
  expect(listedIds).not.toContain(archivedId);
  expect(listedIds).not.toContain(personButtonId);
};

describe('List Workflow buttons', () => {
  it('gives a Button user the active buttons of the object, with names and descriptions', async () => {
    const { status, body } = await listWorkflowButtons(
      await signIn(TEST_USERS.firstMember),
      'opportunity',
    );

    expect(status).toBe(200);
    expectOnlyActiveOpportunityButtons(body);
    expect(
      body.answer === 'BUTTONS' &&
        body.workflowButtons.find(({ id }) => id === sendQuoteId),
    ).toEqual({
      id: sendQuoteId,
      name: uniqueTestName('Send quote'),
      description: 'Emails the latest quote to the contact',
    });
  });

  it('counts a role with full access as holding Use workflow buttons', async () => {
    const { body } = await listWorkflowButtons(
      await signIn(TEST_USERS.admin),
      'opportunity',
    );

    expectOnlyActiveOpportunityButtons(body);
  });

  it('tells a person without Use workflow buttons that they have no access', async () => {
    const { status, body } = await listWorkflowButtons(
      await signIn(TEST_USERS.secondMember),
      'opportunity',
    );

    expect(status).toBe(200);
    expect(body).toEqual({ answer: 'NO_ACCESS' });
  });

  it('says there are none for an object without active buttons', async () => {
    const { body } = await listWorkflowButtons(
      await signIn(TEST_USERS.firstMember),
      'task',
    );

    expect(body).toEqual({ answer: 'NONE' });
  });

  it('says there are none for an object Workflow buttons cannot target', async () => {
    const { body } = await listWorkflowButtons(
      await signIn(TEST_USERS.firstMember),
      'company',
    );

    expect(body).toEqual({ answer: 'NONE' });
  });

  it('leaves out a button no active workflow listens to and marks it not connected', async () => {
    const { body } = await listWorkflowButtons(
      await signIn(TEST_USERS.firstMember),
      'opportunity',
    );

    expect(listedIdsOf(body)).not.toContain(notConnectedId);
    expect(await findConnectionStatus(notConnectedId)).toBe('NOT_CONNECTED');
    expect(await findConnectionStatus(sendQuoteId)).toBe('CONNECTED');
  });

  it('offers a button once a listening workflow is activated, until the last one is deactivated', async () => {
    const token = await signIn(TEST_USERS.firstMember);
    const followUpId = await createWorkflowButton(
      { name: uniqueTestName('Follow up'), targetObject: 'OPPORTUNITY' },
      cleanup,
    );
    const followUpWorkflowId = await createButtonWorkflow(
      {
        name: uniqueTestName('Follow up workflow'),
        workflowButtonId: followUpId,
        isActive: false,
      },
      cleanup,
    );

    expect(
      listedIdsOf((await listWorkflowButtons(token, 'opportunity')).body),
    ).not.toContain(followUpId);

    await activateWorkflow(followUpWorkflowId);

    expect(
      listedIdsOf((await listWorkflowButtons(token, 'opportunity')).body),
    ).toContain(followUpId);
    expect(await findConnectionStatus(followUpId)).toBe('CONNECTED');

    await deactivateWorkflow(followUpWorkflowId);

    expect(
      listedIdsOf((await listWorkflowButtons(token, 'opportunity')).body),
    ).not.toContain(followUpId);
    expect(await findConnectionStatus(followUpId)).toBe('NOT_CONNECTED');
  });

  it('updates connection statuses even when a person without Use workflow buttons opens the list', async () => {
    const newlyConnectedId = await createWorkflowButton(
      { name: uniqueTestName('Newly connected'), targetObject: 'OPPORTUNITY' },
      cleanup,
    );

    await connectWorkflow(newlyConnectedId, 'Newly connected');

    expect(await findConnectionStatus(newlyConnectedId)).toBe('NOT_CONNECTED');

    const { body } = await listWorkflowButtons(
      await signIn(TEST_USERS.secondMember),
      'opportunity',
    );

    expect(body).toEqual({ answer: 'NO_ACCESS' });
    expect(await findConnectionStatus(newlyConnectedId)).toBe('CONNECTED');
  });

  it('leaves Button users unable to read workflows themselves', async () => {
    await expect(
      requestGraphql({
        endpoint: 'graphql',
        token: await signIn(TEST_USERS.firstMember),
        query: '{ coreWorkflows(first: 1) { edges { node { id } } } }',
      }),
    ).rejects.toThrow(/FORBIDDEN/);
  });

  it('refuses calls made with an API key', async () => {
    const { status, body } = await listWorkflowButtons(
      getApiKey(),
      'opportunity',
    );

    expect(status).toBe(403);
    expect(body).not.toHaveProperty('workflowButtons');
  });
});
