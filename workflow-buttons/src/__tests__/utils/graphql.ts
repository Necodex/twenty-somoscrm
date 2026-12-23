type GraphqlEndpoint = 'graphql' | 'metadata';

type GraphqlError = { message: string; extensions?: { code?: string } };

type GraphqlRequest = {
  endpoint: GraphqlEndpoint;
  token: string;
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
      `GraphQL ${endpoint} request failed: ${body.errors
        .map((error) => `${error.extensions?.code ?? ''} ${error.message}`)
        .join('; ')}\n${query}`,
    );
  }

  return body.data as TData;
};
