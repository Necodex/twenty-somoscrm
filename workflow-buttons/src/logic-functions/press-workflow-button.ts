import { defineLogicFunction } from 'twenty-sdk/define';
import {
  emitEvent,
  type LogicFunctionExecutionContext,
  type RoutePayload,
} from 'twenty-sdk/logic-function';

import { MAX_RECORD_IDS_PER_PRESS_REQUEST } from 'src/constants/max-record-ids-per-press-request';
import { MAX_RECORDS_PER_PRESS } from 'src/constants/max-records-per-press';
import {
  PRESS_WORKFLOW_BUTTON_LOGIC_FUNCTION_UNIVERSAL_IDENTIFIER,
  WORKFLOW_BUTTON_PRESSED_EVENT_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';
import { buildErrorResponse } from 'src/logic-functions/utils/build-error-response';
import { buildNoPersonResponse } from 'src/logic-functions/utils/build-no-person-response';
import { callerCanReadEveryRecord } from 'src/logic-functions/utils/caller-can-read-every-record';
import { callerHoldsUseWorkflowButtons } from 'src/logic-functions/utils/caller-holds-use-workflow-buttons';
import { fetchConnectedWorkflowButtonIds } from 'src/logic-functions/utils/fetch-connected-workflow-button-ids';
import {
  findWorkflowButton,
  type FoundWorkflowButton,
} from 'src/logic-functions/utils/find-workflow-button';
import { isCalledByPerson } from 'src/logic-functions/utils/is-called-by-person';
import {
  parsePressWorkflowButtonBody,
  type PressWorkflowButtonRequest,
} from 'src/logic-functions/utils/parse-press-workflow-button-body';
import { saveButtonPresses } from 'src/logic-functions/utils/save-button-presses';
import { type PressWorkflowButtonAnswer } from 'src/types/press-workflow-button-answer';

const decidePress = async (
  request: PressWorkflowButtonRequest,
  workflowButton: FoundWorkflowButton | undefined,
): Promise<PressWorkflowButtonAnswer> => {
  if (!(await callerHoldsUseWorkflowButtons())) {
    return { outcome: 'REFUSED', reason: 'NO_PERMISSION' };
  }

  if (request.recordIds.length > MAX_RECORDS_PER_PRESS) {
    return { outcome: 'REFUSED', reason: 'OVER_CAP' };
  }

  if (
    workflowButton === undefined ||
    !workflowButton.isActive ||
    !(await fetchConnectedWorkflowButtonIds()).has(workflowButton.id)
  ) {
    return { outcome: 'REFUSED', reason: 'NOT_CONNECTED' };
  }

  if (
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
    return buildErrorResponse(
      400,
      `Expected a Workflow button id and 1 to ${MAX_RECORD_IDS_PER_PRESS_REQUEST} record ids, all uuids`,
    );
  }

  const workflowButton = await findWorkflowButton(request.workflowButtonId);
  const answer = await decidePress(request, workflowButton);
  const presserWorkspaceMemberId = context.workspaceMemberId;

  // Saved before any event is sent, so no run starts without its Button press
  await saveButtonPresses({
    workflowButton,
    recordIds: request.recordIds,
    presserWorkspaceMemberId,
    answer,
  });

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
