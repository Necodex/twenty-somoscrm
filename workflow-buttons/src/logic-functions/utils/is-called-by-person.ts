import { type LogicFunctionExecutionContext } from 'twenty-sdk/logic-function';

// API keys pass route auth but have no person behind them
export const isCalledByPerson = (
  context: LogicFunctionExecutionContext,
): context is LogicFunctionExecutionContext & { workspaceMemberId: string } =>
  typeof context.workspaceMemberId === 'string';
