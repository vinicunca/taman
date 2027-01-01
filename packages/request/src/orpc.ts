import type { NestedClient } from '@orpc/client';
import type { RetryLinkPluginContext } from '@orpc/client/plugins';
import type { RouterContract, RouterContractClient } from '@orpc/contract';
import { COMMON_ERROR_STATUSES, createORPCClient, ORPCError, ResponseError } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import { RetryLinkPlugin } from '@orpc/client/plugins';

export type RpcFetch = (url: string, init: RequestInit) => Promise<Response>;
export type RpcClientContext = RetryLinkPluginContext;

/** Client type for a contract-first API: `ContractClient<typeof contract>`. */
export type ContractClient<TContract extends RouterContract> = RouterContractClient<TContract, RpcClientContext>;

type HeaderRecord = Record<string, string>;

export interface RpcClientOptions {
  /** Full RPC endpoint, e.g. `https://api.example.com/api/rpc`. */
  url: string;
  /** Override `fetch` (tests, SSR, Worker-to-Worker calls). */
  fetch?: RpcFetch;
  /** Extra headers per request, e.g. `Authorization: Bearer …`. */
  headers?: HeaderRecord | (() => HeaderRecord | Promise<HeaderRecord>);
  /** No default. Pass `'include'` for cross-origin cookie auth. */
  credentials?: RequestCredentials;
}

/**
 * HTTP status behind an error: the response's own, else the one its code maps
 * to (errors raised inside an already open stream arrive without a response).
 */
function getErrorStatus(error: unknown): number | undefined {
  const source = error instanceof ORPCError
    ? error.cause
    : error;

  if (source instanceof ResponseError) {
    return source.response.status;
  }

  return error instanceof ORPCError
    ? (COMMON_ERROR_STATUSES as Record<string, number>)[error.code]
    : undefined;
}

/**
 * Pass as `context` when consuming a stream: reconnects forever after network
 * drops and resumes from the last event id. A 5xx (proxy hiccup, Worker
 * restart) is retried too; a 4xx such as UNAUTHORIZED stops the stream.
 */
export const LIVE_RETRY: RpcClientContext = {
  retry: Number.POSITIVE_INFINITY,
  shouldRetry: ({ error }) => {
    const status = getErrorStatus(error);
    return status === undefined || status < 400 || status >= 500;
  },
};

/** oRPC takes the origin and the path separately. */
function splitUrl(url: string): { origin?: string; path: `/${string}` } {
  const scheme = url.indexOf('://');
  const pathStart = url.indexOf('/', scheme === -1
    ? 0
    : scheme + 3);

  if (pathStart === -1) {
    return { origin: url, path: '/' };
  }

  return {
    origin: url.slice(0, pathStart) || undefined,
    path: `/${url.slice(pathStart + 1)}`,
  };
}

export function createRpcClient<TClient extends NestedClient<RpcClientContext>>(options: RpcClientOptions): TClient {
  const baseFetch: RpcFetch = options.fetch ?? ((url, init) => globalThis.fetch(url, init));
  const { credentials } = options;
  const { origin, path } = splitUrl(options.url);

  const link = new RPCLink<RpcClientContext>({
    origin,
    url: path,
    headers: async () => (typeof options.headers === 'function'
      ? await options.headers()
      : options.headers ?? {}),
    fetch: (url, init) => baseFetch(url, credentials
      ? { ...init, credentials }
      : init),
    plugins: [
      new RetryLinkPlugin(),
    ],
  });

  return createORPCClient<TClient>(link);
}

export { isDefinedError, ORPCError, safe } from '@orpc/client';
