import { getApiKey } from 'src/__tests__/utils/api-key';
import { destroyButtonPresses } from 'src/__tests__/utils/button-presses';
import { type Cleanup } from 'src/__tests__/utils/cleanup';
import { requestGraphql } from 'src/__tests__/utils/graphql';
import { type WorkflowButtonTargetObject } from 'src/constants/workflow-button-target-objects';

type WorkflowButtonInput = {
  name: string;
  description?: string;
  targetObject: WorkflowButtonTargetObject;
  isActive?: boolean;
};

// Does nothing when the button is already gone
export const destroyWorkflowButton = (workflowButtonId: string) =>
  requestGraphql({
    endpoint: 'graphql',
    token: getApiKey(),
    query: `mutation ($id: UUID!) { destroyWorkflowButtons(filter: { id: { eq: $id } }) { id } }`,
    variables: { id: workflowButtonId },
  });

export const createWorkflowButton = async (
  { name, description, targetObject, isActive = true }: WorkflowButtonInput,
  cleanup: Cleanup,
) => {
  const { createWorkflowButton } = await requestGraphql<{
    createWorkflowButton: { id: string };
  }>({
    endpoint: 'graphql',
    token: getApiKey(),
    query: `mutation ($data: WorkflowButtonCreateInput!) { createWorkflowButton(data: $data) { id } }`,
    variables: { data: { name, description, targetObject, isActive } },
  });

  cleanup.add(() => destroyWorkflowButton(createWorkflowButton.id));
  cleanup.add(() =>
    destroyButtonPresses({ workflowButtonId: createWorkflowButton.id }),
  );

  return createWorkflowButton.id;
};

// What a Workflow manager sees on the Workflow button record
export const findConnectionStatus = async (workflowButtonId: string) => {
  const { workflowButton } = await requestGraphql<{
    workflowButton: { connectionStatus: string };
  }>({
    endpoint: 'graphql',
    token: getApiKey(),
    query: `query ($id: UUID!) { workflowButton(filter: { id: { eq: $id } }) { connectionStatus } }`,
    variables: { id: workflowButtonId },
  });

  return workflowButton.connectionStatus;
};
