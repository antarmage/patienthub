import { readClientInstallation } from "@workspace/api-zod/client-installation";

try {
  const raw = process.env.CLIENT_INSTALLATION_CONFIG;
  if (raw === undefined) throw new Error("CLIENT_INSTALLATION_CONFIG is required for client preflight.");
  const config = readClientInstallation(raw);
  console.log(JSON.stringify({ valid: true, mode: config.mode, features: config.features }, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Installation validation failed.");
  process.exitCode = 1;
}
