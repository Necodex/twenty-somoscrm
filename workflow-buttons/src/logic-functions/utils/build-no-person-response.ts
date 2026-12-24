import { buildErrorResponse } from 'src/logic-functions/utils/build-error-response';

export const buildNoPersonResponse = () =>
  buildErrorResponse(
    403,
    'Workflow buttons must be used by a signed-in person',
  );
