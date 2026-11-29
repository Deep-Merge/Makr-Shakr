/**
 * The only data entry point the UI uses. Each call is routed to the seed or the
 * live provider according to its domain's source setting.
 */
import type { Provider } from "./provider";
import { METHOD_DOMAIN } from "./provider";
import { seedProvider } from "./seed/provider";
import { liveProvider } from "./live/provider";
import { sourceOf, anyLive } from "./sources";
import { clock } from "./clock";
import type { DataDomain } from "./types";

if (anyLive()) clock.forceReal();

export const api = new Proxy({} as Provider, {
  get(_t, prop: string) {
    const domain = METHOD_DOMAIN[prop as keyof Provider];
    const impl = domain && sourceOf(domain) === "live" ? liveProvider : seedProvider;
    return (impl as unknown as Record<string, unknown>)[prop];
  },
});

export const isLive = (d: DataDomain) => sourceOf(d) === "live";
