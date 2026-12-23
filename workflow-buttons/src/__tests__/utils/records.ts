import { getApiKey } from 'src/__tests__/utils/api-key';
import { type Cleanup } from 'src/__tests__/utils/cleanup';
import { requestGraphql } from 'src/__tests__/utils/graphql';

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

// Created with the API key and destroyed on cleanup
export const createTestRecord = async (
  {
    objectNameSingular,
    data,
  }: { objectNameSingular: string; data: Record<string, unknown> },
  cleanup: Cleanup,
) => {
  const typeName = capitalize(objectNameSingular);
  const created = await requestGraphql<Record<string, { id: string }>>({
    endpoint: 'graphql',
    token: getApiKey(),
    query: `mutation ($data: ${typeName}CreateInput!) { create${typeName}(data: $data) { id } }`,
    variables: { data },
  });
  const recordId = created[`create${typeName}`].id;

  cleanup.add(() =>
    requestGraphql({
      endpoint: 'graphql',
      token: getApiKey(),
      query: `mutation ($id: UUID!) { destroy${typeName}(id: $id) { id } }`,
      variables: { id: recordId },
    }),
  );

  return recordId;
};
