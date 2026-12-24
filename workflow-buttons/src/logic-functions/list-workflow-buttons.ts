import { defineLogicFunction } from 'twenty-sdk/define';
import {
  type LogicFunctionExecutionContext,
  type RoutePayload,
} from 'twenty-sdk/logic-function';

import { LIST_WORKFLOW_BUTTONS_LOGIC_FUNCTION_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import {
  WORKFLOW_BUTTON_TARGET_OBJECTS,
  type WorkflowButtonTargetObject,
} from 'src/constants/workflow-button-target-objects';
import { buildNoPersonResponse } from 'src/logic-functions/utils/build-no-person-response';
import { callerHoldsUseWorkflowButtons } from 'src/logic-functions/utils/caller-holds-use-workflow-buttons';
import { fetchConnectedWorkflowButtonIds } from 'src/logic-functions/utils/fetch-connected-workflow-button-ids';
import { isCalledByPerson } from 'src/logic-functions/utils/is-called-by-person';
import { refreshConnectionStatuses } from 'src/logic-functions/utils/refresh-connection-statuses';
import { requestGraphqlAsApplication } from 'src/logic-functions/utils/request-graphql';
import {
  type ListedWorkflowButton,
  type ListWorkflowButtonsAnswer,
} from 'src/types/list-workflow-buttons-answer';

type ListWorkflowButtonsBody = { objectNameSingular?: string };

const fetchOfferedWorkflowButtons = async (
  targetObject: WorkflowButtonTargetObject,
  connectedWorkflowButtonIds: Set<string>,
) => {
  if (connectedWorkflowButtonIds.size === 0) {
    return [];
  }

  const { workflowButtons } = await requestGraphqlAsApplication<{
    workflowButtons: { edges: { node: ListedWorkflowButton }[] };
  }>({
    endpoint: 'graphql',
    query: `query ($targetObject: [WorkflowButtonTargetObjectEnum], $connectedIds: [UUID!]) {
      workflowButtons(
        first: 200
        filter: {
          isActive: { eq: true }
          targetObject: { in: $targetObject }
          id: { in: $connectedIds }
        }
        orderBy: [{ name: AscNullsLast }]
      ) { edges { node { id name description } } }
    }`,
    variables: {
      targetObject: [targetObject],
      connectedIds: [...connectedWorkflowButtonIds],
    },
  });

  return workflowButtons.edges.map(({ node }) => node);
};

const handler = async (
  event: RoutePayload<ListWorkflowButtonsBody>,
  context: LogicFunctionExecutionContext,
) => {
  if (!isCalledByPerson(context)) {
    return buildNoPersonResponse();
  }

  const [holdsUseWorkflowButtons, connectedWorkflowButtonIds] =
    await Promise.all([
      callerHoldsUseWorkflowButtons(),
      fetchConnectedWorkflowButtonIds(),
    ]);

  await refreshConnectionStatuses(connectedWorkflowButtonIds);

  if (!holdsUseWorkflowButtons) {
    return { answer: 'NO_ACCESS' } satisfies ListWorkflowButtonsAnswer;
  }

  const targetObject = WORKFLOW_BUTTON_TARGET_OBJECTS.find(
    ({ objectNameSingular }) =>
      objectNameSingular === event.body?.objectNameSingular,
  );

  if (targetObject === undefined) {
    return { answer: 'NONE' } satisfies ListWorkflowButtonsAnswer;
  }

  const workflowButtons = await fetchOfferedWorkflowButtons(
    targetObject.value,
    connectedWorkflowButtonIds,
  );

  return (
    workflowButtons.length > 0
      ? { answer: 'BUTTONS', workflowButtons }
      : { answer: 'NONE' }
  ) satisfies ListWorkflowButtonsAnswer;
};

export default defineLogicFunction({
  universalIdentifier: LIST_WORKFLOW_BUTTONS_LOGIC_FUNCTION_UNIVERSAL_IDENTIFIER,
  name: 'list-workflow-buttons',
  description:
    "Lists the Workflow buttons a signed-in Button user can press on a record's object",
  timeoutSeconds: 30,
  handler,
  httpRouteTriggerSettings: {
    path: '/workflow-buttons/list',
    httpMethod: 'POST',
    isAuthRequired: true,
  },
});
