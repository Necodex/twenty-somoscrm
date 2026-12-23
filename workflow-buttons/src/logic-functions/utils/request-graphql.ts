type GraphqlError = { message: string; extensions?: { code?: string } };

type GraphqlRequest = {
  endpoint: 'graphql' | 'metadata';
  token: string | undefined;
  query: string;
  variables?: Record<string, unknown>;
};

export const requestGraphql = async <TData>({
  endpoint,
  token,
  query,
  variables,
}: GraphqlRequest): Promise<TData> => {
  const response = await fetch(`${process.env.TWENTY_API_URL}/${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
  });
  const body = (await response.json()) as {
    data?: TData;
    errors?: GraphqlError[];
  };

  if (body.errors !== undefined && body.errors.length > 0) {
    throw new Error(
      body.errors
        .map((error) => `${error.extensions?.code ?? 'ERROR'}: ${error.message}`)
        .join('; '),
    );
  }

  return body.data as TData;
};

// Acts as the person who called the route, limited to what they may do
export const requestGraphqlAsCaller = <TData>(
  request: Omit<GraphqlRequest, 'token'>,
) =>
  requestGraphql<TData>({
    ...request,
    token: process.env.TWENTY_APP_ACCESS_TOKEN,
  });

export const requestGraphqlAsApplication = <TData>(
  request: Omit<GraphqlRequest, 'token'>,
) =>
  requestGraphql<TData>({
    ...request,
    token: process.env.TWENTY_APP_APPLICATION_ACCESS_TOKEN,
  });
