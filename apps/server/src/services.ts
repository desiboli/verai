import { createAuth } from "@verai/auth";
import { createDb } from "../../../packages/db/src";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
