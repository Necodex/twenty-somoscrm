import { defineEvent } from 'twenty-sdk/define';

import { WORKFLOW_BUTTON_PRESSED_EVENT_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';

// The record id is a plain uuid: a record property is tied to one object, and buttons target several
export default defineEvent({
  universalIdentifier: WORKFLOW_BUTTON_PRESSED_EVENT_UNIVERSAL_IDENTIFIER,
  name: 'workflowButtonPressed',
  label: 'Workflow button pressed',
  description:
    'A Button user pressed a Workflow button on a record. Filter on the Workflow button id to listen to one button.',
  icon: 'IconSettingsAutomation',
  schema: {
    type: 'object',
    properties: {
      workflowButtonId: {
        type: 'string',
        format: 'uuid',
        description: 'Workflow button that was pressed',
      },
      recordId: {
        type: 'string',
        format: 'uuid',
        description: 'Record the button was pressed on',
      },
      presserWorkspaceMemberId: {
        type: 'string',
        format: 'uuid',
        description: 'Workspace member who pressed the button',
      },
    },
    required: ['workflowButtonId', 'recordId', 'presserWorkspaceMemberId'],
  },
});
