// cloudflare.config.ts names its Durable Object by Worker name, which cf types as a bare namespace. This gives it its
// class: the old `wrangler types` output, kept in one place.
import type { RateLimiter } from "@dustinedwards/site-runtime/rate-limit/durable-object";

export const rateLimiterOf = (env: Env) =>
  env.RATE_LIMITER as unknown as DurableObjectNamespace<RateLimiter>;
