import openNext from "./.open-next/worker.js";
import config from "./.open-next/digest-assets.mjs";
import { digestResponse } from "./lib/digest-assets.ts";
import { observeRequest } from "./lib/request-errors.ts";

export * from "./.open-next/worker.js";

export default {
  fetch(request, env, ctx) {
    return observeRequest(request, env.CF_VERSION_METADATA?.id, () =>
      digestResponse(request, env.ASSETS, config, () => openNext.fetch(request, env, ctx)),
    );
  },
};
