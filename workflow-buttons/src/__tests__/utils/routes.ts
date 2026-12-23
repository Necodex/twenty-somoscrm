export type RouteResponse<TBody> = { status: number; body: TBody };

export const callRoute = async <TBody>(
  path: string,
  { token, body }: { token: string; body: unknown },
): Promise<RouteResponse<TBody>> => {
  const response = await fetch(`${process.env.TWENTY_API_URL}/s${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  return { status: response.status, body: (await response.json()) as TBody };
};
