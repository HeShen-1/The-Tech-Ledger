import { installErrorFilter } from "./lib/request-errors.ts";

export { onRequestError } from "./lib/request-errors.ts";

export function register() {
  if (process.env.NODE_ENV === "production") installErrorFilter();
}
