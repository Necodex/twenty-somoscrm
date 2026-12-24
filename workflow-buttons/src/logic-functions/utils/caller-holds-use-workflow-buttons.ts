import { USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY } from 'src/constants/use-workflow-buttons-permission-flag-key';
import { requestGraphqlAsCaller } from 'src/logic-functions/utils/request-graphql';

type CallerRole = {
  canUpdateAllSettings: boolean;
  permissionFlags: { flag: string }[] | null;
};

// Twenty does not evaluate app-defined flags, so role-wide settings access is counted here
export const callerHoldsUseWorkflowButtons = async () => {
  const { currentUser } = await requestGraphqlAsCaller<{
    currentUser: { workspaceMember: { roles: CallerRole[] } | null };
  }>({
    endpoint: 'metadata',
    query:
      '{ currentUser { workspaceMember { roles { canUpdateAllSettings permissionFlags { flag } } } } }',
  });

  return (currentUser.workspaceMember?.roles ?? []).some(
    (role) =>
      role.canUpdateAllSettings ||
      (role.permissionFlags ?? []).some(
        ({ flag }) => flag === USE_WORKFLOW_BUTTONS_PERMISSION_FLAG_KEY,
      ),
  );
};
