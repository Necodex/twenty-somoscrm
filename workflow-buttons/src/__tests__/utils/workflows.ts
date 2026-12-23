import { randomUUID } from 'crypto';

import { type Cleanup } from 'src/__tests__/utils/cleanup';
import { requestGraphql } from 'src/__tests__/utils/graphql';
import {
  signIn,
  TEST_USERS,
  type TestUserEmail,
} from 'src/__tests__/utils/test-users';
import { WORKFLOW_BUTTON_PRESSED_EVENT_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';

type WorkflowOptions = {
  name: string;
  creator?: TestUserEmail;
  isActive?: boolean;
  isPrivate?: boolean;
};

type ButtonWorkflowInput = WorkflowOptions & { workflowButtonId: string };

type PressedPropertyFilter = {
  propertyName: 'workflowButtonId' | 'recordId';
  value: string;
};

export type WorkflowRun = {
  id: string;
  status: string;
  triggerProperties: Record<string, unknown> | undefined;
  // Who the run acts as (ADR-0002): the workflow's creator for UI-built workflows
  actingWorkspaceMemberId: string | undefined;
};

const TERMINAL_RUN_STATUSES = ['COMPLETED', 'FAILED', 'STOPPED'];

const requestAs = async <TData>(
  email: TestUserEmail,
  query: string,
  variables?: Record<string, unknown>,
) =>
  requestGraphql<TData>({
    endpoint: 'graphql',
    token: await signIn(email),
    query,
    variables,
  });

// The trigger a Workflow manager builds in the visual editor, filtered on one event property
const buildButtonPressedTrigger = ({
  propertyName,
  value,
}: PressedPropertyFilter) => {
  const stepFilterGroupId = randomUUID();

  return {
    name: 'Workflow button pressed',
    type: 'APP_EVENT',
    position: { x: 0, y: 0 },
    nextStepIds: [],
    settings: {
      eventUniversalIdentifier:
        WORKFLOW_BUTTON_PRESSED_EVENT_UNIVERSAL_IDENTIFIER,
      outputSchema: {},
      filter: {
        stepFilterGroups: [{ id: stepFilterGroupId, logicalOperator: 'AND' }],
        stepFilters: [
          {
            id: randomUUID(),
            type: 'string',
            stepOutputKey: `{{trigger.properties.${propertyName}}}`,
            operand: 'IS',
            value,
            stepFilterGroupId,
            positionInStepFilterGroup: 0,
          },
        ],
      },
    },
  };
};

export const deleteWorkflow = (
  workflowId: string,
  creator: TestUserEmail = TEST_USERS.admin,
) =>
  requestAs(
    creator,
    `mutation ($input: DeleteCoreWorkflowsInput!) { deleteCoreWorkflows(input: $input) { id } }`,
    { input: { coreWorkflowIds: [workflowId] } },
  );

// A workflow built through the API has a single version
const findOnlyVersionId = async (
  workflowId: string,
  creator: TestUserEmail,
) => {
  const { coreWorkflowVersionsByCoreWorkflowId } = await requestAs<{
    coreWorkflowVersionsByCoreWorkflowId: { id: string }[];
  }>(
    creator,
    `query ($id: UUID!) { coreWorkflowVersionsByCoreWorkflowId(coreWorkflowId: $id) { id } }`,
    { id: workflowId },
  );

  return coreWorkflowVersionsByCoreWorkflowId[0].id;
};

const setWorkflowActive = async (
  workflowId: string,
  isActive: boolean,
  creator: TestUserEmail,
) => {
  const mutation = isActive
    ? 'activateCoreWorkflowVersion'
    : 'deactivateCoreWorkflowVersion';

  await requestAs(
    creator,
    `mutation ($id: UUID!) { ${mutation}(coreWorkflowVersionId: $id) }`,
    { id: await findOnlyVersionId(workflowId, creator) },
  );
};

export const activateWorkflow = (
  workflowId: string,
  creator: TestUserEmail = TEST_USERS.admin,
) => setWorkflowActive(workflowId, true, creator);

export const deactivateWorkflow = (
  workflowId: string,
  creator: TestUserEmail = TEST_USERS.admin,
) => setWorkflowActive(workflowId, false, creator);

// Created through the API with a person's token, like a workflow built in the UI,
// so its runs act as that person
const createButtonPressedWorkflow = async (
  {
    name,
    creator = TEST_USERS.admin,
    isActive = true,
    isPrivate = false,
  }: WorkflowOptions,
  filter: PressedPropertyFilter,
  cleanup: Cleanup,
) => {
  const { createCoreWorkflow } = await requestAs<{
    createCoreWorkflow: { id: string };
  }>(
    creator,
    `mutation ($input: CreateCoreWorkflowInput!) { createCoreWorkflow(input: $input) { id } }`,
    { input: { name, isPrivate } },
  );
  const workflowId = createCoreWorkflow.id;

  cleanup.add(() => deleteWorkflow(workflowId, creator));

  const versionId = await findOnlyVersionId(workflowId, creator);

  await requestAs(
    creator,
    `mutation ($input: UpdateCoreWorkflowVersionTriggerInput!) {
      updateCoreWorkflowVersionTrigger(input: $input) { trigger }
    }`,
    {
      input: {
        coreWorkflowVersionId: versionId,
        trigger: buildButtonPressedTrigger(filter),
      },
    },
  );
  await requestAs(
    creator,
    `mutation ($input: CreateCoreWorkflowVersionStepInput!) {
      createCoreWorkflowVersionStep(input: $input) { stepsDiff }
    }`,
    {
      input: {
        coreWorkflowVersionId: versionId,
        stepType: 'FIND_RECORDS',
        parentStepId: 'trigger',
        position: { x: 200, y: 0 },
      },
    },
  );
  if (isActive) {
    await activateWorkflow(workflowId, creator);
  }

  return workflowId;
};

export const createButtonWorkflow = (
  { workflowButtonId, ...options }: ButtonWorkflowInput,
  cleanup: Cleanup,
) =>
  createButtonPressedWorkflow(
    options,
    { propertyName: 'workflowButtonId', value: workflowButtonId },
    cleanup,
  );

// Runs on every press on the record, whatever the button, without connecting any
export const createRecordWatchingWorkflow = (
  { recordId, ...options }: WorkflowOptions & { recordId: string },
  cleanup: Cleanup,
) =>
  createButtonPressedWorkflow(
    options,
    { propertyName: 'recordId', value: recordId },
    cleanup,
  );

export const findWorkflowRuns = async (
  workflowId: string,
): Promise<WorkflowRun[]> => {
  const { workflowRuns } = await requestAs<{
    workflowRuns: {
      edges: {
        node: {
          id: string;
          status: string;
          state: {
            stepInfos?: {
              trigger?: { result?: { properties?: Record<string, unknown> } };
            };
            identity?: { authority?: { workspaceMemberId?: string } };
          } | null;
        };
      }[];
    };
  }>(
    TEST_USERS.admin,
    `query ($workflowId: UUID!) {
      workflowRuns(filter: { coreWorkflowId: { eq: $workflowId } }) {
        edges { node { id status state } }
      }
    }`,
    { workflowId },
  );

  return workflowRuns.edges.map(({ node }) => ({
    id: node.id,
    status: node.status,
    triggerProperties: node.state?.stepInfos?.trigger?.result?.properties,
    actingWorkspaceMemberId: node.state?.identity?.authority?.workspaceMemberId,
  }));
};

const sleep = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

// Resolves once the workflow has at least `count` finished runs
export const waitForWorkflowRuns = async (
  workflowId: string,
  {
    count = 1,
    timeoutMs = 60_000,
  }: { count?: number; timeoutMs?: number } = {},
) => {
  const deadline = Date.now() + timeoutMs;
  let runs: WorkflowRun[] = [];

  while (Date.now() < deadline) {
    runs = await findWorkflowRuns(workflowId);

    const finishedRuns = runs.filter(({ status }) =>
      TERMINAL_RUN_STATUSES.includes(status),
    );

    if (finishedRuns.length >= count && finishedRuns.length === runs.length) {
      return runs;
    }

    await sleep(1_000);
  }

  throw new Error(
    `Workflow ${workflowId} had ${runs.length} run(s) after ${timeoutMs} ms, expected ${count} finished: ${JSON.stringify(runs)}`,
  );
};
