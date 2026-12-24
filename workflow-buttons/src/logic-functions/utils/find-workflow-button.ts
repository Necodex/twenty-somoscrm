import { type WorkflowButtonTargetObject } from 'src/constants/workflow-button-target-objects';
import { requestGraphqlAsApplication } from 'src/logic-functions/utils/request-graphql';

export type FoundWorkflowButton = {
  id: string;
  name: string | null;
  targetObject: WorkflowButtonTargetObject;
  isActive: boolean;
};

export const findWorkflowButton = async (workflowButtonId: string) => {
  const { workflowButtons } = await requestGraphqlAsApplication<{
    workflowButtons: { edges: { node: FoundWorkflowButton }[] };
  }>({
    endpoint: 'graphql',
    query: `query ($workflowButtonId: UUID!) {
      workflowButtons(filter: { id: { eq: $workflowButtonId } }) { edges { node { id name targetObject isActive } } }
    }`,
    variables: { workflowButtonId },
  });

  return workflowButtons.edges[0]?.node;
};
