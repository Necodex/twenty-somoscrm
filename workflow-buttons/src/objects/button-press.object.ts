import {
  defineObject,
  FieldType,
  OnDeleteAction,
  RelationType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'twenty-sdk/define';

import {
  BUTTON_PRESS_OUTCOMES,
  BUTTON_PRESS_REFUSAL_REASONS,
} from 'src/constants/button-press-outcomes';
import {
  BUTTON_PRESS_OBJECT_UNIVERSAL_IDENTIFIER,
  BUTTON_PRESS_OUTCOME_FIELD_UNIVERSAL_IDENTIFIER,
  BUTTON_PRESS_PRESSED_AT_FIELD_UNIVERSAL_IDENTIFIER,
  BUTTON_PRESS_PRESSER_FIELD_UNIVERSAL_IDENTIFIER,
  BUTTON_PRESS_RECORD_ID_FIELD_UNIVERSAL_IDENTIFIER,
  BUTTON_PRESS_REFUSAL_REASON_FIELD_UNIVERSAL_IDENTIFIER,
  BUTTON_PRESS_WORKFLOW_BUTTON_FIELD_UNIVERSAL_IDENTIFIER,
  WORKFLOW_BUTTON_BUTTON_PRESSES_FIELD_UNIVERSAL_IDENTIFIER,
  WORKFLOW_BUTTON_OBJECT_UNIVERSAL_IDENTIFIER,
  WORKSPACE_MEMBER_BUTTON_PRESSES_FIELD_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';

export default defineObject({
  universalIdentifier: BUTTON_PRESS_OBJECT_UNIVERSAL_IDENTIFIER,
  nameSingular: 'buttonPress',
  namePlural: 'buttonPresses',
  labelSingular: 'Button press',
  labelPlural: 'Button presses',
  description:
    'One attempt to start a Workflow button on one record, started or refused. Only the Workflow buttons app writes them.',
  icon: 'IconHistory',
  isUICreatable: false,
  isUIEditable: false,
  disabledObjectPermissionActions: [
    'canCreateObjectRecords',
    'canUpdateObjectRecords',
    'canSoftDeleteObjectRecords',
    'canDestroyObjectRecords',
  ],
  fields: [
    {
      universalIdentifier:
        BUTTON_PRESS_WORKFLOW_BUTTON_FIELD_UNIVERSAL_IDENTIFIER,
      name: 'workflowButton',
      type: FieldType.RELATION,
      label: 'Workflow button',
      description: 'Empty once the Workflow button is deleted',
      icon: 'IconSettingsAutomation',
      isNullable: true,
      relationTargetObjectMetadataUniversalIdentifier:
        WORKFLOW_BUTTON_OBJECT_UNIVERSAL_IDENTIFIER,
      relationTargetFieldMetadataUniversalIdentifier:
        WORKFLOW_BUTTON_BUTTON_PRESSES_FIELD_UNIVERSAL_IDENTIFIER,
      universalSettings: {
        relationType: RelationType.MANY_TO_ONE,
        onDelete: OnDeleteAction.SET_NULL,
        joinColumnName: 'workflowButtonId',
      },
    },
    {
      universalIdentifier: BUTTON_PRESS_RECORD_ID_FIELD_UNIVERSAL_IDENTIFIER,
      name: 'recordId',
      type: FieldType.UUID,
      label: 'Record id',
      description: 'Record the button was pressed on',
      icon: 'IconId',
    },
    {
      universalIdentifier: BUTTON_PRESS_PRESSER_FIELD_UNIVERSAL_IDENTIFIER,
      name: 'presser',
      type: FieldType.RELATION,
      label: 'Pressed by',
      icon: 'IconUserCircle',
      isNullable: true,
      relationTargetObjectMetadataUniversalIdentifier:
        STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.workspaceMember
          .universalIdentifier,
      relationTargetFieldMetadataUniversalIdentifier:
        WORKSPACE_MEMBER_BUTTON_PRESSES_FIELD_UNIVERSAL_IDENTIFIER,
      universalSettings: {
        relationType: RelationType.MANY_TO_ONE,
        onDelete: OnDeleteAction.SET_NULL,
        joinColumnName: 'presserId',
      },
    },
    {
      universalIdentifier: BUTTON_PRESS_PRESSED_AT_FIELD_UNIVERSAL_IDENTIFIER,
      name: 'pressedAt',
      type: FieldType.DATE_TIME,
      label: 'Pressed at',
      icon: 'IconCalendarClock',
      defaultValue: 'now',
    },
    {
      universalIdentifier: BUTTON_PRESS_OUTCOME_FIELD_UNIVERSAL_IDENTIFIER,
      name: 'outcome',
      type: FieldType.SELECT,
      label: 'Outcome',
      icon: 'IconProgressCheck',
      defaultValue: "'REFUSED'",
      options: BUTTON_PRESS_OUTCOMES.map(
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
        BUTTON_PRESS_REFUSAL_REASON_FIELD_UNIVERSAL_IDENTIFIER,
      name: 'refusalReason',
      type: FieldType.SELECT,
      label: 'Refusal reason',
      description: 'Empty when the press started',
      icon: 'IconBan',
      isNullable: true,
      options: BUTTON_PRESS_REFUSAL_REASONS.map(
        ({ value, label, color }, position) => ({
          value,
          label,
          color,
          position,
        }),
      ),
    },
  ],
});
