import {
  type LogicFunctionExecutionContext,
  Response,
} from 'twenty-sdk/logic-function';

// API keys pass route auth but have no person behind them
export const isCalledByPerson = (
  context: LogicFunctionExecutionContext,
): context is LogicFunctionExecutionContext & { workspaceMemberId: string } =>
  typeof context.workspaceMemberId === 'string';

export const buildNoPersonResponse = () =>
  new Response(
    { error: 'Workflow buttons must be used by a signed-in person' },
    { status: 403, headers: { 'Content-Type': 'application/json' } },
  );
