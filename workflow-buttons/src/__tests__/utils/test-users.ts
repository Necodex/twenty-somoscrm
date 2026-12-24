import { requestGraphql } from 'src/logic-functions/utils/request-graphql';

// Users seeded in the `twenty local start --test` workspace; all share this password
const SEEDED_PASSWORD = 'tim@apple.dev';

export const TEST_USERS = {
  admin: 'tim@apple.dev',
  firstMember: 'jony.ive@apple.dev',
  secondMember: 'phil.schiler@apple.dev',
  thirdMember: 'jane.austen@apple.dev',
} as const;

export type TestUserEmail = (typeof TEST_USERS)[keyof typeof TEST_USERS];

const accessTokenByEmail = new Map<string, string>();

const fetchAccessToken = async (email: string) => {
  const origin = process.env.TWENTY_API_URL as string;
  const loginResponse = await fetch(`${origin}/metadata`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({
      query: `mutation ($email: String!, $password: String!, $origin: String!) {
        getLoginTokenFromCredentials(email: $email, password: $password, origin: $origin) { loginToken { token } }
      }`,
      variables: { email, password: SEEDED_PASSWORD, origin },
    }),
  });
  const loginBody = await loginResponse.json();
  const loginToken =
    loginBody.data?.getLoginTokenFromCredentials?.loginToken?.token;

  if (!loginToken) {
    throw new Error(
      `Sign-in failed for ${email}: ${JSON.stringify(loginBody.errors)}`,
    );
  }

  const tokensResponse = await fetch(`${origin}/metadata`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({
      query: `mutation ($loginToken: String!, $origin: String!) {
        getAuthTokensFromLoginToken(loginToken: $loginToken, origin: $origin) {
          tokens { accessOrWorkspaceAgnosticToken { token } }
        }
      }`,
      variables: { loginToken, origin },
    }),
  });
  const tokensBody = await tokensResponse.json();
  const accessToken =
    tokensBody.data?.getAuthTokensFromLoginToken?.tokens
      ?.accessOrWorkspaceAgnosticToken?.token;

  if (!accessToken) {
    throw new Error(
      `Token exchange failed for ${email}: ${JSON.stringify(tokensBody.errors)}`,
    );
  }

  return accessToken as string;
};

export const signIn = async (email: TestUserEmail) => {
  const cachedAccessToken = accessTokenByEmail.get(email);

  if (cachedAccessToken !== undefined) {
    return cachedAccessToken;
  }

  const accessToken = await fetchAccessToken(email);

  accessTokenByEmail.set(email, accessToken);

  return accessToken;
};

export const findWorkspaceMemberIdOrThrow = async (email: TestUserEmail) => {
  const { getRoles } = await requestGraphql<{
    getRoles: { workspaceMembers: { id: string; userEmail: string }[] }[];
  }>({
    endpoint: 'metadata',
    token: await signIn(TEST_USERS.admin),
    query: '{ getRoles { workspaceMembers { id userEmail } } }',
  });
  const workspaceMember = getRoles
    .flatMap((role) => role.workspaceMembers)
    .find((member) => member.userEmail === email);

  if (workspaceMember === undefined) {
    throw new Error(`No workspace member for ${email}`);
  }

  return workspaceMember.id;
};
