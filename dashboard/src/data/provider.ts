import type {
  Alert, AlertRule, AuditEvent, DataDomain, Drink, HealthSnapshot, MakrRecipe, MappingRow, RequestQuery,
  RobotRequest, RobotSnapshot, SalesOrder, ToastMenuItem, User, Venue,
} from "./types";

/** The single contract both seed and live data implement. */
export interface Provider {
  venue(): Promise<Venue>;
  catalog(): Promise<Drink[]>;
  recipes(): Promise<MakrRecipe[]>;
  toastMenu(): Promise<ToastMenuItem[]>;
  mappings(): Promise<MappingRow[]>;
  requests(q?: RequestQuery): Promise<RobotRequest[]>;
  sales(fromBd: string, toBd: string): Promise<{ orders: SalesOrder[]; requests: RobotRequest[] }>;
  robot(): Promise<RobotSnapshot>;
  health(): Promise<HealthSnapshot>;
  alerts(): Promise<Alert[]>;
  alertRules(): Promise<AlertRule[]>;
  audit(): Promise<AuditEvent[]>;
  users(): Promise<User[]>;

  retryRequest(id: number): Promise<boolean>;
  markSent(id: number): Promise<boolean>;
  cancelRequest(id: number): Promise<boolean>;
  saveMapping(toastItemGuid: string, patch: Partial<MappingRow>): Promise<boolean>;
  setDrinkEnabled(drinkId: string, enabled: boolean): Promise<boolean>;
  ackAlert(id: string): Promise<boolean>;
  resolveAlert(id: string): Promise<boolean>;
  saveRule(rule: AlertRule): Promise<boolean>;
}

/** Which domain each Provider method belongs to (drives the seed/live switch). */
export const METHOD_DOMAIN: Record<keyof Provider, DataDomain> = {
  venue: "venue",
  catalog: "catalog",
  recipes: "mappings",
  toastMenu: "mappings",
  mappings: "mappings",
  requests: "requests",
  sales: "sales",
  robot: "robot",
  health: "health",
  alerts: "alerts",
  alertRules: "alerts",
  audit: "audit",
  users: "users",
  retryRequest: "requests",
  markSent: "requests",
  cancelRequest: "requests",
  saveMapping: "mappings",
  setDrinkEnabled: "catalog",
  ackAlert: "alerts",
  resolveAlert: "alerts",
  saveRule: "alerts",
};
