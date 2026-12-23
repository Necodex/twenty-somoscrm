import { requestGraphqlAsApplication } from 'src/logic-functions/utils/request-graphql';
import { type WorkflowButtonConnectionStatus } from 'src/constants/workflow-button-connection-statuses';

const updateConnectionStatus = (
  filter: Record<string, unknown>,
  connectionStatus: WorkflowButtonConnectionStatus,
) =>
  requestGraphqlAsApplication({
    endpoint: 'graphql',
    query: `mutation ($filter: WorkflowButtonFilterInput!, $data: WorkflowButtonUpdateInput!) {
      updateWorkflowButtons(filter: $filter, data: $data) { id }
    }`,
    variables: { filter, data: { connectionStatus } },
  });

const storedStatusOtherThan = (
  connectionStatus: WorkflowButtonConnectionStatus,
) => ({
  or: [
    { connectionStatus: { is: 'NULL' } },
    { not: { connectionStatus: { eq: connectionStatus } } },
  ],
});

// Writes only the buttons whose stored status is stale
export const refreshConnectionStatuses = async (
  connectedWorkflowButtonIds: Set<string>,
) => {
  const connectedIds = [...connectedWorkflowButtonIds];

  await updateConnectionStatus(
    {
      and: [
        storedStatusOtherThan('NOT_CONNECTED'),
        ...(connectedIds.length > 0
          ? [{ not: { id: { in: connectedIds } } }]
          : []),
      ],
    },
    'NOT_CONNECTED',
  );

  if (connectedIds.length > 0) {
    await updateConnectionStatus(
      {
        and: [storedStatusOtherThan('CONNECTED'), { id: { in: connectedIds } }],
      },
      'CONNECTED',
    );
  }
};
