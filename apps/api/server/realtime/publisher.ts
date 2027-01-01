import type { DurablePublisher } from '@orpc/cloudflare';
import type { Publisher } from '@orpc/publisher';
import type { TodoEvent } from '@taman/api-contract';
import { MemoryPublisher } from '@orpc/publisher/memory';

export type TodoPublisher = Publisher<Record<string, TodoEvent>>;

type DurableObjectNamespaceLike = ConstructorParameters<typeof DurablePublisher>[0];

export interface TodoPublisherEnv {
  /** Durable Object namespace bound in the Worker (see nitro.config.ts). */
  TODO_PUBLISHER?: DurableObjectNamespaceLike;
}

/** One channel per organization, so a subscriber only ever sees its own org. */
export function todoChannel(organizationId: string): string {
  return `todo:${organizationId}`;
}

let publisherPromise: Promise<TodoPublisher> | undefined;

/**
 * The only place that decides how realtime events fan out.
 *
 * - Cloudflare (binding present): `DurablePublisher` — one Durable Object per
 *   channel relays events between Worker isolates.
 * - `nitro dev` / Node: `MemoryPublisher`, which only fans out in-process.
 *
 * `@orpc/cloudflare` imports `cloudflare:workers`, so it is loaded lazily and
 * never evaluated under Node.
 *
 * Every Workers request context passes `cloudflareEnv(event)` here, so the first call
 * on a given isolate always sees the binding and memoizes the right publisher for it.
 */
export function getTodoPublisher(env?: TodoPublisherEnv): Promise<TodoPublisher> {
  publisherPromise ??= createTodoPublisher(env);
  return publisherPromise;
}

async function createTodoPublisher(env?: TodoPublisherEnv): Promise<TodoPublisher> {
  if (env?.TODO_PUBLISHER) {
    const { DurablePublisher } = await import('@orpc/cloudflare');
    return new DurablePublisher<Record<string, TodoEvent>>(env.TODO_PUBLISHER);
  }

  return new MemoryPublisher<Record<string, TodoEvent>>({
    resume: { ttl: 300_000 },
  });
}
