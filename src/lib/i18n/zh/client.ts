import type { Dict } from "../core";
import { authClient } from "./auth-client";
import { entityClient } from "./entity-client";
import { appClient } from "./app-client";

/** Strings used inside client components (shipped to the browser), one file per area. */
export const zhClient: Dict = {
  ...authClient,
  ...entityClient,
  ...appClient,
};
