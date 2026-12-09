import { initClientObservability } from "@/lib/client/observability";

void initClientObservability();

// Router-transition tracing is intentionally not enabled (errors only).
export function onRouterTransitionStart() {}
