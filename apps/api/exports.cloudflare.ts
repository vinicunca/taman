import { DurablePublisherObject } from '@orpc/cloudflare';

type PublisherObjectArgs = ConstructorParameters<typeof DurablePublisherObject>;

/**
 * Relays todo events between Worker isolates. Resume keeps five minutes of
 * events so a reconnecting client catches up via `lastEventId`.
 */
export class TodoPublisherObject extends DurablePublisherObject {
  constructor(ctx: PublisherObjectArgs[0], env: PublisherObjectArgs[1]) {
    super(ctx, env, {
      resume: { ttl: 300_000 },
    });
  }
}
