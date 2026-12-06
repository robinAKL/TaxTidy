// Chinese dictionary for server-rendered text, one file per area so each can be edited on its own.
import type { Dict } from "../core";
import { common } from "./common";
import { landing } from "./landing";
import { auth } from "./auth";
import { dashboard } from "./dashboard";
import { entity } from "./entity";
import { workspace } from "./workspace";
import { actions } from "./actions";
import { zhClient } from "./client";

export const zh: Dict = { ...common, ...landing, ...auth, ...dashboard, ...entity, ...workspace, ...actions, ...zhClient };
