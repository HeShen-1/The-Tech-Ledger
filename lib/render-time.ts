import { cache } from "react";

/** One clock reading per server render, including retries near a UTC day boundary. */
export const renderTime = cache(Date.now);
