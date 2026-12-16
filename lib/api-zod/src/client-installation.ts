import { z } from "zod/v4";

export const clientFeatures = [
  "registration", "appointments", "billing", "vitals", "reports", "emr",
  "consultation", "reminders", "inventory", "analytics", "patient_portal",
  "programs", "attendance", "telemedicine", "ai", "report_extraction", "genomics",
] as const;
export type ClientFeature = typeof clientFeatures[number];

export const featureDependencies: Record<ClientFeature, readonly ClientFeature[]> = {
  registration: [],
  appointments: ["registration"],
  billing: ["registration"],
  vitals: ["appointments"],
  reports: ["registration"],
  emr: ["registration"],
  consultation: ["emr", "appointments"],
  reminders: ["appointments"],
  inventory: ["billing"],
  analytics: ["registration"],
  patient_portal: ["emr", "appointments", "reports"],
  programs: ["emr"],
  attendance: [],
  telemedicine: ["consultation"],
  ai: ["emr"],
  report_extraction: ["reports", "emr"],
  genomics: ["patient_portal"],
};

const plans: Record<"reception" | "emr" | "consultation" | "custom", readonly ClientFeature[]> = {
  reception: ["registration", "appointments"],
  emr: ["registration", "appointments", "reports", "emr"],
  consultation: ["registration", "appointments", "reports", "emr", "consultation"],
  custom: [],
};
const identifier = z.string().regex(/^[a-z0-9][a-z0-9_-]{1,63}$/);
export const clientInstallationSchema = z.object({
  isolation: z.literal("dedicated"),
  clientId: identifier,
  clientName: z.string().trim().min(1).max(120),
  clientType: z.enum(["single_clinic", "organisation_branch", "independent_clinic"]),
  organisationId: identifier.optional(),
  branch: z.object({ id: identifier, name: z.string().trim().min(1).max(120) }).strict(),
  plan: z.object({
    id: z.enum(["reception", "emr", "consultation", "custom"]),
    overrides: z.partialRecord(z.enum(clientFeatures), z.boolean()).default({}),
  }).strict(),
}).strict().superRefine((value, context) => {
  if (value.clientType === "organisation_branch" && !value.organisationId) {
    context.addIssue({ code: "custom", path: ["organisationId"], message: "An organisation branch requires an organisation ID." });
  }
});
export type ClientInstallation = z.infer<typeof clientInstallationSchema>;
export type Installation = {
  mode: "legacy" | "dedicated";
  client: ClientInstallation | null;
  features: Readonly<Record<ClientFeature, boolean>>;
};

export function readClientInstallation(raw: string | undefined): Installation {
  if (raw === undefined) {
    return { mode: "legacy", client: null, features: Object.freeze(Object.fromEntries(clientFeatures.map((feature) => [feature, true])) as Record<ClientFeature, boolean>) };
  }
  let input: unknown;
  try { input = JSON.parse(raw); }
  catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new Error("CLIENT_INSTALLATION_CONFIG must contain valid JSON.");
  }
  const parsed = clientInstallationSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(`Invalid CLIENT_INSTALLATION_CONFIG: ${parsed.error.issues.map((issue) => `${issue.path.join(".") || "config"} (${issue.code})`).join("; ")}`);
  }
  const client = parsed.data;
  const features = Object.fromEntries(clientFeatures.map((feature) =>
    [feature, client.plan.overrides[feature] ?? plans[client.plan.id].includes(feature)],
  )) as Record<ClientFeature, boolean>;
  for (const feature of clientFeatures) {
    if (!features[feature]) continue;
    const missing = featureDependencies[feature].filter((dependency) => !features[dependency]);
    if (missing.length) throw new Error(`Invalid client plan: ${feature} requires ${missing.join(", ")}.`);
  }
  return { mode: "dedicated", client, features: Object.freeze(features) };
}

export function installationCapabilities(installation: Installation) {
  return {
    mode: installation.mode,
    clientName: installation.client?.clientName ?? null,
    branchName: installation.client?.branch.name ?? null,
    features: installation.features,
  };
}
