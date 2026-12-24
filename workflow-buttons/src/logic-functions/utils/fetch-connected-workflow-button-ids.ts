import { findListenedWorkflowButtonIds } from 'src/logic-functions/utils/find-listened-workflow-button-ids';
import { requestGraphqlAsApplication } from 'src/logic-functions/utils/request-graphql';

const ACTIVE_WORKFLOWS_PAGE_SIZE = 200;

type ActiveWorkflowsPage = {
  coreWorkflows: {
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    edges: { node: { lastPublishedCoreWorkflowVersionId: string | null } }[];
  };
};

const fetchActiveWorkflowVersionIds = async () => {
  const versionIds: string[] = [];
  let after: string | null = null;

  do {
    const { coreWorkflows }: ActiveWorkflowsPage =
      await requestGraphqlAsApplication<ActiveWorkflowsPage>({
        endpoint: 'graphql',
        query: `query ($after: String) {
        coreWorkflows(
          first: ${ACTIVE_WORKFLOWS_PAGE_SIZE}
          after: $after
          filter: { logicalOperator: AND, rules: [{ fieldKey: STATUSES, operand: CONTAINS, value: "[\\"ACTIVE\\"]" }] }
        ) {
          pageInfo { hasNextPage endCursor }
          edges { node { lastPublishedCoreWorkflowVersionId } }
        }
      }`,
        variables: { after },
      });

    for (const { node } of coreWorkflows.edges) {
      if (node.lastPublishedCoreWorkflowVersionId !== null) {
        versionIds.push(node.lastPublishedCoreWorkflowVersionId);
      }
    }

    after = coreWorkflows.pageInfo.hasNextPage
      ? coreWorkflows.pageInfo.endCursor
      : null;
  } while (after !== null);

  return versionIds;
};

// Version lists leave the trigger out and the API refuses aliased root fields,
// so each active version is read on its own
const fetchActiveTrigger = async (versionId: string) => {
  const { coreWorkflowVersionById } = await requestGraphqlAsApplication<{
    coreWorkflowVersionById: { status: string; trigger: unknown } | null;
  }>({
    endpoint: 'graphql',
    query: `query ($id: UUID!) {
      coreWorkflowVersionById(coreWorkflowVersionId: $id) { status trigger }
    }`,
    variables: { id: versionId },
  });

  return coreWorkflowVersionById?.status === 'ACTIVE'
    ? coreWorkflowVersionById.trigger
    : null;
};

// Read live as the app, since Button users cannot see workflows.
// Private workflows are hidden from the app, so they never connect a button.
export const fetchConnectedWorkflowButtonIds = async () =>
  findListenedWorkflowButtonIds(
    await Promise.all(
      (await fetchActiveWorkflowVersionIds()).map(fetchActiveTrigger),
    ),
  );
