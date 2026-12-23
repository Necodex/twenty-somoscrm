import { defineApplication } from 'twenty-sdk/define';

import {
  APP_DESCRIPTION,
  APP_DISPLAY_NAME,
  WORKSPACE_CUSTOM_APPLICATION_ROLE_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';

const APPLICATION_ID_VARIABLE = 'WORKFLOW_BUTTONS_APPLICATION_ID';

// The Custom application's id is random per workspace, so it is never committed
const readApplicationUniversalIdentifierOrThrow = () => {
  const applicationUniversalIdentifier = process.env[APPLICATION_ID_VARIABLE];

  if (!applicationUniversalIdentifier) {
    throw new Error(
      `${APPLICATION_ID_VARIABLE} is not set. Set it to the target workspace's Custom application universal identifier (see README).`,
    );
  }

  return applicationUniversalIdentifier;
};

export default defineApplication({
  universalIdentifier: readApplicationUniversalIdentifierOrThrow(),
  displayName: APP_DISPLAY_NAME,
  description: APP_DESCRIPTION,
  defaultRoleUniversalIdentifier:
    WORKSPACE_CUSTOM_APPLICATION_ROLE_UNIVERSAL_IDENTIFIER,
});
