import { type FoundWorkflowButton } from 'src/logic-functions/utils/find-workflow-button';
import { requestGraphqlAsApplication } from 'src/logic-functions/utils/request-graphql';
import { type PressWorkflowButtonAnswer } from 'src/types/press-workflow-button-answer';

// Written as the app: nobody else may create Button presses
export const saveButtonPresses = async ({
  workflowButton,
  recordIds,
  presserWorkspaceMemberId,
  answer,
}: {
  // Undefined for a deleted or forged id, which a relation cannot point to
  workflowButton: FoundWorkflowButton | undefined;
  recordIds: string[];
  presserWorkspaceMemberId: string;
  answer: PressWorkflowButtonAnswer;
}) => {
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
