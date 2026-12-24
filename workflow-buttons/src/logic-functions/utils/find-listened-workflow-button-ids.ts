import { WORKFLOW_BUTTON_PRESSED_EVENT_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';

type StepFilter = {
  stepOutputKey?: unknown;
  operand?: unknown;
  value?: unknown;
};

type StoredTrigger = {
  type?: unknown;
  settings?: {
    eventUniversalIdentifier?: unknown;
    filter?: { stepFilters?: StepFilter[] };
  };
};

const WORKFLOW_BUTTON_ID_OUTPUT_KEY = '{{trigger.properties.workflowButtonId}}';

// Mirrors the trigger the visual editor stores for "Workflow button pressed"
// with a "workflowButtonId is <id>" filter
const listenedWorkflowButtonIdsOf = (trigger: unknown) => {
  if (typeof trigger !== 'object' || trigger === null) {
    return [];
  }

  const { type, settings } = trigger as StoredTrigger;

  if (
    type !== 'APP_EVENT' ||
    settings?.eventUniversalIdentifier !==
      WORKFLOW_BUTTON_PRESSED_EVENT_UNIVERSAL_IDENTIFIER
  ) {
    return [];
  }

  return (settings.filter?.stepFilters ?? []).flatMap(
    ({ stepOutputKey, operand, value }) =>
      stepOutputKey === WORKFLOW_BUTTON_ID_OUTPUT_KEY &&
      operand === 'IS' &&
      typeof value === 'string'
        ? [value]
        : [],
  );
};

export const findListenedWorkflowButtonIds = (triggers: unknown[]) =>
  new Set(triggers.flatMap(listenedWorkflowButtonIdsOf));
