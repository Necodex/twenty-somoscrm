import { signIn, TEST_USERS } from 'src/__tests__/utils/test-users';
import { requestGraphql } from 'src/logic-functions/utils/request-graphql';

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

type ButtonPressFilter = { workflowButtonId: string } | { recordId: string };

const toGraphqlFilter = (filter: ButtonPressFilter) =>
  Object.fromEntries(
    Object.entries(filter).map(([fieldName, value]) => [
      fieldName,
      { eq: value },
    ]),
  );

export const findButtonPresses = async (filter: ButtonPressFilter) => {
  const { buttonPresses } = await requestGraphql<{
    buttonPresses: { edges: { node: SavedButtonPress }[] };
  }>({
    endpoint: 'graphql',
    token: await signIn(TEST_USERS.admin),
    query: `query ($filter: ButtonPressFilterInput!) {
      buttonPresses(filter: $filter) {
        edges { node { id name workflowButtonId recordId presserId pressedAt outcome refusalReason } }
      }
    }`,
    variables: { filter: toGraphqlFilter(filter) },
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
const DESTROY_BUTTON_PRESSES_SOURCE = `export const main = async ({ filter }) => {
  const response = await fetch(process.env.TWENTY_API_URL + '/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + process.env.TWENTY_APP_APPLICATION_ACCESS_TOKEN,
    },
    body: JSON.stringify({
      query: 'mutation ($filter: ButtonPressFilterInput!) { destroyButtonPresses(filter: $filter) { id } }',
      variables: { filter },
    }),
  });
  const body = await response.json();

  if (body.errors) {
    throw new Error(JSON.stringify(body.errors));
  }

  return body.data;
};`;

export const destroyButtonPresses = async (filter: ButtonPressFilter) => {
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
      {
        input: {
          id: createOneLogicFunction.id,
          payload: { filter: toGraphqlFilter(filter) },
        },
      },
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
