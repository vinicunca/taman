# @vinicunca/request

## 0.2.0

### Minor Changes

- 41a365b: Upgrade to oRPC 2. The server must run oRPC 2 as well: the wire format changed.
  
  - A custom `fetch` (`RpcFetch`) now receives `(url: string, init: RequestInit)` instead of a `Request`.
  - `ORPCError` no longer has a `status`; check `error.code`.
  - `url` may now be a path such as `/api/rpc`, resolved against the current origin.
