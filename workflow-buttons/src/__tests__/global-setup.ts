import { runTwenty } from 'src/__tests__/run-twenty';
import { getApiKey } from 'src/__tests__/utils/api-key';
import { requestGraphql } from 'src/logic-functions/utils/request-graphql';

const checkServerOrThrow = async (apiUrl: string) => {
  const response = await fetch(`${apiUrl}/healthz`).catch(() => {
    throw new Error(`Twenty server is not reachable at ${apiUrl}`);
  });

  if (!response.ok) {
    throw new Error(`Server at ${apiUrl} returned ${response.status}`);
  }
};

const readCustomApplicationUniversalIdentifier = async () => {
  const { currentWorkspace } = await requestGraphql<{
    currentWorkspace: {
      workspaceCustomApplication: { universalIdentifier: string };
    };
  }>({
    endpoint: 'metadata',
    token: getApiKey(),
    query:
      '{ currentWorkspace { workspaceCustomApplication { universalIdentifier } } }',
  });

  return currentWorkspace.workspaceCustomApplication.universalIdentifier;
};

// No teardown: the Custom application cannot be uninstalled, so each test cleans up after itself
export const setup = async () => {
  await checkServerOrThrow(process.env.TWENTY_API_URL as string);

  process.env.WORKFLOW_BUTTONS_APPLICATION_ID =
    await readCustomApplicationUniversalIdentifier();

  const result = await runTwenty(['app', 'apply']);

  if (!result.ok) {
    throw new Error(
      `App apply failed: ${result.error.code} ${result.error.message}`,
    );
  }
};
