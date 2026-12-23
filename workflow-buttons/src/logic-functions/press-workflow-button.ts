import { defineLogicFunction } from 'twenty-sdk/define';
import {
  emitEvent,
  type LogicFunctionExecutionContext,
  Response,
  type RoutePayload,
} from 'twenty-sdk/logic-function';

import { MAX_RECORDS_PER_PRESS } from 'src/constants/max-records-per-press';
import {
  PRESS_WORKFLOW_BUTTON_LOGIC_FUNCTION_UNIVERSAL_IDENTIFIER,
  WORKFLOW_BUTTON_PRESSED_EVENT_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';
import { callerCanReadEveryRecord } from 'src/logic-functions/utils/caller-can-read-every-record';
import { callerHoldsUseWorkflowButtons } from 'src/logic-functions/utils/caller-holds-use-workflow-buttons';
import { fetchConnectedWorkflowButtonIds } from 'src/logic-functions/utils/connected-workflow-buttons';
import { findWorkflowButton } from 'src/logic-functions/utils/find-workflow-button';
import {
  parsePressWorkflowButtonBody,
  type PressWorkflowButtonRequest,
} from 'src/logic-functions/utils/parse-press-workflow-button-body';
import {
  buildNoPersonResponse,
  isCalledByPerson,
} from 'src/logic-functions/utils/refuse-callers-without-person';
import { saveButtonPresses } from 'src/logic-functions/utils/save-button-presses';
import { type PressWorkflowButtonAnswer } from 'src/types/press-workflow-button-answer';

const decidePress = async (
  request: PressWorkflowButtonRequest,
): Promise<PressWorkflowButtonAnswer> => {
  if (!(await callerHoldsUseWorkflowButtons())) {
    return { outcome: 'REFUSED', reason: 'NO_PERMISSION' };
  }

  if (request.recordIds.length > MAX_RECORDS_PER_PRESS) {
    return { outcome: 'REFUSED', reason: 'OVER_CAP' };
  }

  if (
    !(await fetchConnectedWorkflowButtonIds()).has(request.workflowButtonId)
  ) {
    return { outcome: 'REFUSED', reason: 'NOT_CONNECTED' };
  }

  const workflowButton = await findWorkflowButton(request.workflowButtonId);

  // Without the button we cannot tell which object the records belong to
  if (
    workflowButton === undefined ||
    !(await callerCanReadEveryRecord({
      targetObject: workflowButton.targetObject,
      recordIds: request.recordIds,
    }))
  ) {
    return { outcome: 'REFUSED', reason: 'UNREADABLE_RECORD' };
  }

  return { outcome: 'STARTED' };
};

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

  const answer = await decidePress(request);
  const presserWorkspaceMemberId = context.workspaceMemberId;

  // Saved before any event is sent, so no run starts without its Button press
  await saveButtonPresses({ request, presserWorkspaceMemberId, answer });

  if (answer.outcome === 'STARTED') {
    for (const recordId of request.recordIds) {
      await emitEvent({
        eventUniversalIdentifier:
          WORKFLOW_BUTTON_PRESSED_EVENT_UNIVERSAL_IDENTIFIER,
        properties: {
          workflowButtonId: request.workflowButtonId,
          recordId,
          presserWorkspaceMemberId,
        },
      });
    }
  }

  return answer;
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
