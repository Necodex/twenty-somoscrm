import { Response } from 'twenty-sdk/logic-function';

export const buildErrorResponse = (status: number, error: string) =>
  new Response(
    { error },
    { status, headers: { 'Content-Type': 'application/json' } },
  );
