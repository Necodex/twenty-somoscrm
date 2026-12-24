import { type Cleanup } from 'src/__tests__/utils/cleanup';
import {
  findWorkspaceMemberIdOrThrow,
  signIn,
  TEST_USERS,
  type TestUserEmail,
} from 'src/__tests__/utils/test-users';
import { requestGraphql } from 'src/logic-functions/utils/request-graphql';

type TestRoleInput = {
  label: string;
  canUpdateAllSettings?: boolean;
  permissionFlagKeys?: string[];
};

const requestAsAdmin = async <TData>(
  query: string,
  variables?: Record<string, unknown>,
) =>
  requestGraphql<TData>({
    endpoint: 'metadata',
    token: await signIn(TEST_USERS.admin),
    query,
    variables,
  });

export const setRolePermissionFlags = async (
  roleId: string,
  permissionFlagKeys: string[],
) =>
  requestAsAdmin(
    `mutation ($input: UpsertPermissionFlagsInput!) {
      upsertPermissionFlags(upsertPermissionFlagsInput: $input) { id }
    }`,
    { input: { roleId, permissionFlagKeys } },
  );

export const createTestRole = async (
  { label, canUpdateAllSettings = false, permissionFlagKeys = [] }: TestRoleInput,
  cleanup: Cleanup,
) => {
  const { createOneRole } = await requestAsAdmin<{
    createOneRole: { id: string };
  }>(
    `mutation ($input: CreateRoleInput!) { createOneRole(createRoleInput: $input) { id } }`,
    {
      input: {
        label,
        canUpdateAllSettings,
        canAccessAllTools: true,
        canReadAllObjectRecords: true,
        canUpdateAllObjectRecords: true,
        canSoftDeleteAllObjectRecords: true,
        canDestroyAllObjectRecords: false,
        canBeAssignedToUsers: true,
      },
    },
  );

  cleanup.add(() =>
    requestAsAdmin(`mutation ($roleId: UUID!) { deleteOneRole(roleId: $roleId) }`, {
      roleId: createOneRole.id,
    }),
  );

  if (permissionFlagKeys.length > 0) {
    await setRolePermissionFlags(createOneRole.id, permissionFlagKeys);
  }

  return createOneRole.id;
};

const findRoleIdOfMemberOrThrow = async (workspaceMemberId: string) => {
  const { getRoles } = await requestAsAdmin<{
    getRoles: { id: string; workspaceMembers: { id: string }[] }[];
  }>('{ getRoles { id workspaceMembers { id } } }');
  const role = getRoles.find((candidate) =>
    candidate.workspaceMembers.some((member) => member.id === workspaceMemberId),
  );

  if (role === undefined) {
    throw new Error(`No role found for workspace member ${workspaceMemberId}`);
  }

  return role.id;
};

const updateWorkspaceMemberRole = async (
  workspaceMemberId: string,
  roleId: string,
) =>
  requestAsAdmin(
    `mutation ($workspaceMemberId: UUID!, $roleId: UUID!) {
      updateWorkspaceMemberRole(workspaceMemberId: $workspaceMemberId, roleId: $roleId) { id }
    }`,
    { workspaceMemberId, roleId },
  );

export const assignRole = async (
  email: TestUserEmail,
  roleId: string,
  cleanup: Cleanup,
) => {
  const workspaceMemberId = await findWorkspaceMemberIdOrThrow(email);
  const previousRoleId = await findRoleIdOfMemberOrThrow(workspaceMemberId);

  await updateWorkspaceMemberRole(workspaceMemberId, roleId);
  cleanup.add(() => updateWorkspaceMemberRole(workspaceMemberId, previousRoleId));
};

type ObjectPermissions = {
  canReadObjectRecords: boolean;
  canUpdateObjectRecords: boolean;
  canSoftDeleteObjectRecords: boolean;
  canDestroyObjectRecords: boolean;
};

const findObjectMetadataIdOrThrow = async (objectNameSingular: string) => {
  const { objects } = await requestAsAdmin<{
    objects: { edges: { node: { id: string; nameSingular: string } }[] };
  }>(
    '{ objects(paging: { first: 1000 }) { edges { node { id nameSingular } } } }',
  );
  const objectMetadata = objects.edges.find(
    ({ node }) => node.nameSingular === objectNameSingular,
  );

  if (objectMetadata === undefined) {
    throw new Error(`No object named ${objectNameSingular}`);
  }

  return objectMetadata.node.id;
};

// What an admin sets in Settings > Roles; removed with the role
export const setObjectPermissions = async (
  roleId: string,
  objectNameSingular: string,
  objectPermissions: ObjectPermissions,
) =>
  requestAsAdmin(
    `mutation ($input: UpsertObjectPermissionsInput!) {
      upsertObjectPermissions(upsertObjectPermissionsInput: $input) { objectMetadataId }
    }`,
    {
      input: {
        roleId,
        objectPermissions: [
          {
            objectMetadataId:
              await findObjectMetadataIdOrThrow(objectNameSingular),
            ...objectPermissions,
          },
        ],
      },
    },
  );
