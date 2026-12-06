import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { LANG_COOKIE, makeT, toLocale } from "./core";
import { zh } from "./zh";

export const getLocale = cache(async () => toLocale((await cookies()).get(LANG_COOKIE)?.value));
export const getT = cache(async () => makeT(await getLocale(), zh));
