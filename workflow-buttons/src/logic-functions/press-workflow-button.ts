import { defineLogicFunction } from 'twenty-sdk/define';
import {
  emitEvent,
  type LogicFunctionExecutionContext,
  Response,
  type RoutePayload,
} from 'twenty-sdk/logic-function';

import {
  PRESS_WORKFLOW_BUTTON_LOGIC_FUNCTION_UNIVERSAL_IDENTIFIER,
  WORKFLOW_BUTTON_PRESSED_EVENT_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';
import { callerHoldsUseWorkflowButtons } from 'src/logic-functions/utils/caller-holds-use-workflow-buttons';
import { parsePressWorkflowButtonBody } from 'src/logic-functions/utils/parse-press-workflow-button-body';
import {
  buildNoPersonResponse,
  isCalledByPerson,
} from 'src/logic-functions/utils/refuse-callers-without-person';
import { type PressWorkflowButtonAnswer } from 'src/types/press-workflow-button-answer';

const handler = async (
  event: RoutePayload,
  context: LogicFunctionExecutionContext,
) => {
  if (!isCalledByPerson(context)) {
    return buildNoPersonResponse();
  }

  const request = parsePressWorkflowButtonBody(event.body);

  if (request === undefined) {
    return new Response(
      {
        error:
          'Expected a Workflow button id and at least one record id, all uuids',
      },
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  if (!(await callerHoldsUseWorkflowButtons())) {
    return {
      outcome: 'REFUSED',
      reason: 'NO_PERMISSION',
    } satisfies PressWorkflowButtonAnswer;
  }

  const { workflowButtonId, recordIds } = request;

  for (const recordId of recordIds) {
    await emitEvent({
      eventUniversalIdentifier:
        WORKFLOW_BUTTON_PRESSED_EVENT_UNIVERSAL_IDENTIFIER,
      properties: {
        workflowButtonId,
        recordId,
        presserWorkspaceMemberId: context.workspaceMemberId,
      },
    });
  }

  return { outcome: 'STARTED' } satisfies PressWorkflowButtonAnswer;
};

export default defineLogicFunction({
  universalIdentifier:
    PRESS_WORKFLOW_BUTTON_LOGIC_FUNCTION_UNIVERSAL_IDENTIFIER,
  name: 'press-workflow-button',
  description:
    'Starts the workflows connected to a Workflow button on a record, for a signed-in Button user',
  timeoutSeconds: 30,
  handler,
  httpRouteTriggerSettings: {
    path: '/workflow-buttons/press',
    httpMethod: 'POST',
    isAuthRequired: true,
  },
});
