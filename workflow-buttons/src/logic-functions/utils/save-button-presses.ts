import { requestGraphqlAsApplication } from 'src/logic-functions/utils/request-graphql';
import { type PressWorkflowButtonRequest } from 'src/logic-functions/utils/parse-press-workflow-button-body';
import { type PressWorkflowButtonAnswer } from 'src/types/press-workflow-button-answer';

const findWorkflowButton = async (workflowButtonId: string) => {
  const { workflowButtons } = await requestGraphqlAsApplication<{
    workflowButtons: { edges: { node: { id: string; name: string | null } }[] };
  }>({
    endpoint: 'graphql',
    query: `query ($workflowButtonId: UUID!) {
      workflowButtons(filter: { id: { eq: $workflowButtonId } }) { edges { node { id name } } }
    }`,
    variables: { workflowButtonId },
  });

  return workflowButtons.edges[0]?.node;
};

// Saves one Button press per record with the answer the presser got.
// Written as the app: nobody else may create Button presses.
export const saveButtonPresses = async ({
  request: { workflowButtonId, recordIds },
  presserWorkspaceMemberId,
  answer,
}: {
  request: PressWorkflowButtonRequest;
  presserWorkspaceMemberId: string;
  answer: PressWorkflowButtonAnswer;
}) => {
  // The button may not exist (deleted, or a forged id), which a relation cannot point to
  const workflowButton = await findWorkflowButton(workflowButtonId);

  await requestGraphqlAsApplication({
    endpoint: 'graphql',
    query: `mutation ($data: [ButtonPressCreateInput!]!) { createButtonPresses(data: $data) { id } }`,
    variables: {
      data: recordIds.map((recordId) => ({
        name: workflowButton?.name ?? null,
        workflowButtonId: workflowButton?.id ?? null,
        recordId,
        presserId: presserWorkspaceMemberId,
        outcome: answer.outcome,
        refusalReason: answer.outcome === 'REFUSED' ? answer.reason : null,
      })),
    },
  });
};
