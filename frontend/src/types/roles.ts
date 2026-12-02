export type AppRole =
  | "admin"
  | "beekeeper"
  | "processor"
  | "distributor"
  | "retailer";

export type StakeholderRole = Exclude<AppRole, "admin">;

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Administrator",
  beekeeper: "Beekeeper",
  processor: "Processor",
  distributor: "Distributor",
  retailer: "Retailer",
};

export const ROLE_ROUTES: Record<AppRole, string> = {
  admin: "/admin",
  beekeeper: "/beekeeper",
  processor: "/processor",
  distributor: "/distributor",
  retailer: "/retailer",
};