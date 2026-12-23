import { defineCommandMenuItem, pageType } from 'twenty-sdk/define';

import {
  RUN_WORKFLOW_COMMAND_MENU_ITEM_UNIVERSAL_IDENTIFIER,
  RUN_WORKFLOW_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';

// Shown to everyone: command menu rules cannot see app-defined permissions,
// so the side panel tells people without Use workflow buttons instead
export default defineCommandMenuItem({
  universalIdentifier: RUN_WORKFLOW_COMMAND_MENU_ITEM_UNIVERSAL_IDENTIFIER,
  label: 'Run workflow',
  shortLabel: 'Run workflow',
  isPinned: true,
  availabilityType: 'RECORD_SELECTION',
  conditionalAvailabilityExpression: pageType === 'RECORD_PAGE',
  frontComponentUniversalIdentifier:
    RUN_WORKFLOW_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
});
