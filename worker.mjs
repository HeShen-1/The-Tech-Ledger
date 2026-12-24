import openNext from "./.open-next/worker.js";
import { observeRequest } from "./lib/request-errors.ts";

export * from "./.open-next/worker.js";

export default {
  fetch(request, env, ctx) {
    return observeRequest(request, env.CF_VERSION_METADATA?.id, () => openNext.fetch(request, env, ctx));
  },
};
