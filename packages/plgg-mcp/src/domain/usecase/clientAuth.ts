import { isErr, ok } from "plgg";
import {
  type AuthHeaders,
  type AuthProvider,
  type ClientResult,
} from "plgg-mcp/domain/model/Client";

export const staticHeadersAuth = (
  headers: AuthHeaders,
): AuthProvider => {
  const snapshot = { ...headers };
  return {
    headers: async () => ok({ ...snapshot }),
  };
};

export const bearerTokenAuth = (
  getToken: () => ClientResult<string>,
): AuthProvider => ({
  headers: async () => {
    const token = await getToken();
    return isErr(token)
      ? token
      : ok({
          Authorization: `Bearer ${token.content}`,
        });
  },
});
