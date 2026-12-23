import { defineObject, FieldType, RelationType } from 'twenty-sdk/define';

import {
  BUTTON_PRESS_OBJECT_UNIVERSAL_IDENTIFIER,
  BUTTON_PRESS_WORKFLOW_BUTTON_FIELD_UNIVERSAL_IDENTIFIER,
  WORKFLOW_BUTTON_BUTTON_PRESSES_FIELD_UNIVERSAL_IDENTIFIER,
  WORKFLOW_BUTTON_CONNECTION_STATUS_FIELD_UNIVERSAL_IDENTIFIER,
  WORKFLOW_BUTTON_DESCRIPTION_FIELD_UNIVERSAL_IDENTIFIER,
  WORKFLOW_BUTTON_IS_ACTIVE_FIELD_UNIVERSAL_IDENTIFIER,
  WORKFLOW_BUTTON_OBJECT_UNIVERSAL_IDENTIFIER,
  WORKFLOW_BUTTON_TARGET_OBJECT_FIELD_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';
import { WORKFLOW_BUTTON_CONNECTION_STATUSES } from 'src/constants/workflow-button-connection-statuses';
import { WORKFLOW_BUTTON_TARGET_OBJECTS } from 'src/constants/workflow-button-target-objects';

export default defineObject({
  universalIdentifier: WORKFLOW_BUTTON_OBJECT_UNIVERSAL_IDENTIFIER,
  nameSingular: 'workflowButton',
  namePlural: 'workflowButtons',
  labelSingular: 'Workflow button',
  labelPlural: 'Workflow buttons',
  description:
    "Lets Button users start the workflows connected to it. Those workflows run with their creator's permissions, so whoever connects one vouches for what it does for every Button user.",
  icon: 'IconSettingsAutomation',
  fields: [
    {
      universalIdentifier: WORKFLOW_BUTTON_DESCRIPTION_FIELD_UNIVERSAL_IDENTIFIER,
      name: 'description',
      type: FieldType.TEXT,
      label: 'Description',
      description: 'Shown to Button users under the name',
      icon: 'IconAlignLeft',
      isNullable: true,
    },
    {
      universalIdentifier:
        WORKFLOW_BUTTON_TARGET_OBJECT_FIELD_UNIVERSAL_IDENTIFIER,
      name: 'targetObject',
      type: FieldType.SELECT,
      label: 'Object',
      description: 'Records this button appears on',
      icon: 'IconBox',
      defaultValue: "'PERSON'",
      options: WORKFLOW_BUTTON_TARGET_OBJECTS.map(
        ({ value, label, color }, position) => ({
          value,
          label,
          color,
          position,
        }),
      ),
    },
    {
      universalIdentifier: WORKFLOW_BUTTON_IS_ACTIVE_FIELD_UNIVERSAL_IDENTIFIER,
      name: 'isActive',
      type: FieldType.BOOLEAN,
      label: 'Active',
      description: 'Inactive buttons are hidden from Button users',
      icon: 'IconCheck',
      defaultValue: true,
    },
    {
      universalIdentifier:
        WORKFLOW_BUTTON_CONNECTION_STATUS_FIELD_UNIVERSAL_IDENTIFIER,
      name: 'connectionStatus',
      type: FieldType.SELECT,
      label: 'Connection',
      description:
        'Whether an active workflow listens to this button. Only connected buttons are offered to Button users. Updated whenever Button users open the list.',
      icon: 'IconPlug',
      isUIEditable: false,
      defaultValue: "'NOT_CONNECTED'",
      options: WORKFLOW_BUTTON_CONNECTION_STATUSES.map(
        ({ value, label, color }, position) => ({
          value,
          label,
          color,
          position,
        }),
      ),
    },
    {
      universalIdentifier:
        WORKFLOW_BUTTON_BUTTON_PRESSES_FIELD_UNIVERSAL_IDENTIFIER,
      name: 'buttonPresses',
      type: FieldType.RELATION,
      label: 'Button presses',
      description: 'Every attempt to start this button, started or refused',
      icon: 'IconHistory',
      isNullable: true,
      isUIEditable: false,
      relationTargetObjectMetadataUniversalIdentifier:
        BUTTON_PRESS_OBJECT_UNIVERSAL_IDENTIFIER,
      relationTargetFieldMetadataUniversalIdentifier:
        BUTTON_PRESS_WORKFLOW_BUTTON_FIELD_UNIVERSAL_IDENTIFIER,
      universalSettings: { relationType: RelationType.ONE_TO_MANY },
    },
  ],
});
