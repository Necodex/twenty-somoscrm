import { MAX_RECORDS_PER_PRESS } from 'src/constants/max-records-per-press';
import { WORKFLOW_BUTTON_TARGET_OBJECTS } from 'src/constants/workflow-button-target-objects';
import { type FoundWorkflowButton } from 'src/logic-functions/utils/find-workflow-button';
import {
  GraphqlRequestError,
  requestGraphqlAsCaller,
} from 'src/logic-functions/utils/request-graphql';

// Reads with the caller's own access (ADR 0002), so missing, deleted, other
// objects' and forbidden records all count as unreadable
export const callerCanReadEveryRecord = async ({
  targetObject,
  recordIds,
}: {
  targetObject: FoundWorkflowButton['targetObject'];
  recordIds: string[];
}) => {
  const objectNamePlural = WORKFLOW_BUTTON_TARGET_OBJECTS.find(
    ({ value }) => value === targetObject,
  )?.objectNamePlural;

  if (objectNamePlural === undefined) {
    return false;
  }

  try {
    const readRecords = await requestGraphqlAsCaller<
      Record<string, { edges: { node: { id: string } }[] }>
    >({
      endpoint: 'graphql',
      query: `query ($recordIds: [UUID!]!) {
        ${objectNamePlural}(filter: { id: { in: $recordIds } }, first: ${MAX_RECORDS_PER_PRESS}) { edges { node { id } } }
      }`,
      variables: { recordIds },
    });
    const readRecordIds = new Set(
      readRecords[objectNamePlural].edges.map(({ node }) => node.id),
    );

    return recordIds.every((recordId) => readRecordIds.has(recordId));
  } catch (error) {
    if (
      error instanceof GraphqlRequestError &&
      error.codes.includes('FORBIDDEN')
    ) {
      return false;
    }

    throw error;
  }
};
