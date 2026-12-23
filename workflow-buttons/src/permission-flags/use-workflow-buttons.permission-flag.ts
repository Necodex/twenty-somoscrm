import { definePermissionFlag } from 'twenty-sdk/define';

import { USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY } from 'src/constants/use-workflow-buttons-permission-flag-key';
import { USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';

export default definePermissionFlag({
  universalIdentifier: USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_UNIVERSAL_IDENTIFIER,
  key: USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY,
  label: 'Use workflow buttons',
  description: 'Start the workflows offered as Workflow buttons on records',
  icon: 'IconSettingsAutomation',
  permissionType: 'settings',
});
