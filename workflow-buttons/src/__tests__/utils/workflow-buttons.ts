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

  cleanup.add(() =>
    requestGraphql({
      endpoint: 'graphql',
      token: getApiKey(),
      query: `mutation ($id: UUID!) { destroyWorkflowButton(id: $id) { id } }`,
      variables: { id: createWorkflowButton.id },
    }),
  );
  cleanup.add(() => destroyButtonPresses(createWorkflowButton.id));

  return createWorkflowButton.id;
};
