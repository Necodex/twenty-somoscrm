import { validate as isUuid } from 'uuid';

import { MAX_RECORD_IDS_PER_PRESS_REQUEST } from 'src/constants/max-record-ids-per-press-request';

export type PressWorkflowButtonRequest = {
  workflowButtonId: string;
  recordIds: string[];
};

export const parsePressWorkflowButtonBody = (
  body: unknown,
): PressWorkflowButtonRequest | undefined => {
  const { workflowButtonId, recordIds } = (body ?? {}) as Record<
    string,
    unknown
  >;

  if (
    typeof workflowButtonId !== 'string' ||
    !isUuid(workflowButtonId) ||
    !Array.isArray(recordIds) ||
    recordIds.length === 0 ||
    recordIds.length > MAX_RECORD_IDS_PER_PRESS_REQUEST ||
    !recordIds.every(
      (recordId) => typeof recordId === 'string' && isUuid(recordId),
    )
  ) {
    return undefined;
  }

  return { workflowButtonId, recordIds: [...new Set(recordIds)] };
};
