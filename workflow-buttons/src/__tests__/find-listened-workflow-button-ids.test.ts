import { describe, expect, it } from 'vitest';

import { findListenedWorkflowButtonIds } from 'src/logic-functions/utils/find-listened-workflow-button-ids';

const SEND_QUOTE_BUTTON_ID = '5f0c2d9e-3a1b-4c7d-8e9f-0a1b2c3d4e5f';
const MARK_AS_WON_BUTTON_ID = '7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c0d';
const WORKFLOW_BUTTON_PRESSED_EVENT_ID = '20120ad5-726c-4001-971a-3481cb5ff6b2';

// As the visual editor stores a "Workflow button pressed" trigger with a filter
const buildTrigger = ({
  eventUniversalIdentifier = WORKFLOW_BUTTON_PRESSED_EVENT_ID,
  type = 'APP_EVENT',
  stepFilters,
}: {
  eventUniversalIdentifier?: string;
  type?: string;
  stepFilters: { stepOutputKey: string; operand: string; value: unknown }[];
}) => ({
  name: 'Workflow button pressed',
  type,
  position: { x: 0, y: 0 },
  nextStepIds: [],
  settings: {
    eventUniversalIdentifier,
    outputSchema: {},
    filter: {
      stepFilterGroups: [{ id: 'group', logicalOperator: 'AND' }],
      stepFilters: stepFilters.map((stepFilter, position) => ({
        id: `filter-${position}`,
        type: 'string',
        stepFilterGroupId: 'group',
        positionInStepFilterGroup: position,
        ...stepFilter,
      })),
    },
  },
});

const filterOnButton = (workflowButtonId: unknown) => ({
  stepOutputKey: '{{trigger.properties.workflowButtonId}}',
  operand: 'IS',
  value: workflowButtonId,
});

describe('findListenedWorkflowButtonIds', () => {
  it('finds the buttons that "Workflow button pressed" triggers filter on', () => {
    expect(
      findListenedWorkflowButtonIds([
        buildTrigger({ stepFilters: [filterOnButton(SEND_QUOTE_BUTTON_ID)] }),
        buildTrigger({ stepFilters: [filterOnButton(MARK_AS_WON_BUTTON_ID)] }),
      ]),
    ).toEqual(new Set([SEND_QUOTE_BUTTON_ID, MARK_AS_WON_BUTTON_ID]));
  });

  it('ignores triggers of other kinds or other app events', () => {
    expect(
      findListenedWorkflowButtonIds([
        buildTrigger({
          type: 'DATABASE_EVENT',
          stepFilters: [filterOnButton(SEND_QUOTE_BUTTON_ID)],
        }),
        buildTrigger({
          eventUniversalIdentifier: '0b6a1c4e-2f3d-4e5f-8a9b-1c2d3e4f5a6b',
          stepFilters: [filterOnButton(SEND_QUOTE_BUTTON_ID)],
        }),
        null,
        { type: 'MANUAL', settings: {} },
      ]),
    ).toEqual(new Set());
  });

  it('ignores filters that do not pin one button', () => {
    expect(
      findListenedWorkflowButtonIds([
        buildTrigger({ stepFilters: [] }),
        buildTrigger({
          stepFilters: [
            { ...filterOnButton(SEND_QUOTE_BUTTON_ID), operand: 'IS_NOT' },
          ],
        }),
        buildTrigger({
          stepFilters: [
            {
              ...filterOnButton(SEND_QUOTE_BUTTON_ID),
              stepOutputKey: '{{trigger.properties.recordId}}',
            },
          ],
        }),
      ]),
    ).toEqual(new Set());
  });

  it('finds the button among other filters of the trigger', () => {
    expect(
      findListenedWorkflowButtonIds([
        buildTrigger({
          stepFilters: [
            {
              stepOutputKey: '{{trigger.properties.recordId}}',
              operand: 'IS_NOT_EMPTY',
              value: '',
            },
            filterOnButton(SEND_QUOTE_BUTTON_ID),
          ],
        }),
      ]),
    ).toEqual(new Set([SEND_QUOTE_BUTTON_ID]));
  });
});
