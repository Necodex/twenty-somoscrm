import {
  defineField,
  FieldType,
  RelationType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'twenty-sdk/define';

import {
  BUTTON_PRESS_OBJECT_UNIVERSAL_IDENTIFIER,
  BUTTON_PRESS_PRESSER_FIELD_UNIVERSAL_IDENTIFIER,
  WORKSPACE_MEMBER_BUTTON_PRESSES_FIELD_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';

export default defineField({
  universalIdentifier:
    WORKSPACE_MEMBER_BUTTON_PRESSES_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier:
    STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.workspaceMember.universalIdentifier,
  type: FieldType.RELATION,
  name: 'buttonPresses',
  label: 'Button presses',
  description: 'Workflow buttons this member pressed',
  icon: 'IconHistory',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier:
    BUTTON_PRESS_OBJECT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier:
    BUTTON_PRESS_PRESSER_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: {
    relationType: RelationType.ONE_TO_MANY,
  },
  isUIEditable: false,
});
