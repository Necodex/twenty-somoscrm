import { requestGraphql } from 'src/__tests__/utils/graphql';
import { signIn, TEST_USERS } from 'src/__tests__/utils/test-users';

export type SavedButtonPress = {
  id: string;
  name: string | null;
  workflowButtonId: string | null;
  recordId: string;
  presserId: string | null;
  pressedAt: string;
  outcome: string;
  refusalReason: string | null;
};

export const findButtonPresses = async (workflowButtonId: string) => {
  const { buttonPresses } = await requestGraphql<{
    buttonPresses: { edges: { node: SavedButtonPress }[] };
  }>({
    endpoint: 'graphql',
    token: await signIn(TEST_USERS.admin),
    query: `query ($workflowButtonId: UUID!) {
      buttonPresses(filter: { workflowButtonId: { eq: $workflowButtonId } }) {
        edges { node { id name workflowButtonId recordId presserId pressedAt outcome refusalReason } }
      }
    }`,
    variables: { workflowButtonId },
  });

  return buttonPresses.edges.map(({ node }) => node);
};

const requestMetadataAsAdmin = async <TData>(
  query: string,
  variables: Record<string, unknown>,
) =>
  requestGraphql<TData>({
    endpoint: 'metadata',
    token: await signIn(TEST_USERS.admin),
    query,
    variables,
  });

// Only the Custom application may destroy Button presses, so this runs as a
// short-lived logic function of it, like a workflow Code step would
const DESTROY_BUTTON_PRESSES_SOURCE = `export const main = async ({ workflowButtonId }) => {
  const response = await fetch(process.env.TWENTY_API_URL + '/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + process.env.TWENTY_APP_APPLICATION_ACCESS_TOKEN,
    },
    body: JSON.stringify({
      query: 'mutation ($id: UUID!) { destroyButtonPresses(filter: { workflowButtonId: { eq: $id } }) { id } }',
      variables: { id: workflowButtonId },
    }),
  });
  const body = await response.json();

  if (body.errors) {
    throw new Error(JSON.stringify(body.errors));
  }

  return body.data;
};`;

export const destroyButtonPresses = async (workflowButtonId: string) => {
  const { createOneLogicFunction } = await requestMetadataAsAdmin<{
    createOneLogicFunction: { id: string };
  }>(
    `mutation ($input: CreateLogicFunctionFromSourceInput!) {
      createOneLogicFunction(input: $input) { id }
    }`,
    {
      input: {
        name: 'test-destroy-button-presses',
        source: {
          sourceHandlerCode: DESTROY_BUTTON_PRESSES_SOURCE,
          handlerName: 'main',
        },
      },
    },
  );

  try {
    const { executeOneLogicFunction } = await requestMetadataAsAdmin<{
      executeOneLogicFunction: { status: string; error: unknown };
    }>(
      `mutation ($input: ExecuteOneLogicFunctionInput!) {
        executeOneLogicFunction(input: $input) { status error }
      }`,
      { input: { id: createOneLogicFunction.id, payload: { workflowButtonId } } },
    );

    if (executeOneLogicFunction.status !== 'SUCCESS') {
      throw new Error(
        `Could not destroy Button presses: ${JSON.stringify(executeOneLogicFunction.error)}`,
      );
    }
  } finally {
    await requestMetadataAsAdmin(
      `mutation ($input: LogicFunctionIdInput!) { deleteOneLogicFunction(input: $input) { id } }`,
      { input: { id: createOneLogicFunction.id } },
    );
  }
};
