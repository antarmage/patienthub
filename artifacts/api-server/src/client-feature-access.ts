import type { Express } from "express";
import { installationCapabilities, type ClientFeature, type Installation } from "@workspace/api-zod/client-installation";

type Rule = { path: RegExp; features: readonly ClientFeature[]; methods?: readonly string[] };
const rules: Rule[] = [
  { path: /^\/api\/(?:healthz|livez|installation)\/?$/, features: [], methods: ["GET", "HEAD"] },
  { path: /^\/api\/(?:auth\/passcode|(?:desk|staff)\/auth|staff\/otp\/(?:request|verify)|staff\/session\/renew)\/?$/, features: [], methods: ["POST"] },
  { path: /^\/api\/(?:owner\/staff-accounts(?:\/[^/]+(?:\/(?:name|provider|phone|email|photo))?)?|staff\/profile(?:\/photo)?)\/?$/, features: [] },
  { path: /^\/api\/(?:staff|owner)\/(?:attendance(?:-[^/]+)?|face-attendance|time-off)(?:\/.*)?$/, features: ["attendance"] },
  { path: /^\/api\/(?:owner\/)?(?:booking-catalog|providers|services)(?:\/.*)?$/, features: ["appointments"] },
  { path: /^\/api\/desk\/providers\/?$/, features: ["appointments"] },
  { path: /^\/api\/clinic\/reception-access\/?$/, features: ["registration"] },
  { path: /^\/api\/(?:desk\/)?patients(?:\/\d+)?\/?$/, features: ["registration"] },
  { path: /^\/api\/patients\/by-category\/(?:all|all-patients|today-appointments)\/?$/, features: ["registration"] },
  { path: /^\/api\/appointments\/[^/]+\/reception-vitals\/?$/, features: ["vitals"] },
  { path: /^\/api\/appointments\/[^/]+\/(?:online-[^/]+|telemedicine)(?:\/.*)?$/, features: ["telemedicine"] },
  { path: /^\/api\/(?:desk\/)?appointments(?:\/\d+)?\/?$/, features: ["appointments"] },
  { path: /^\/api\/(?:invoices|invoice-template|billing-catalog|billing-templates|service-packages|owner\/(?:invoice-template|prime-pricing)|patients\/[^/]+\/(?:invoices|invoice-quote))(?:\/.*)?$/, features: ["billing"] },
  { path: /^\/api\/(?:inventory|pharmacy|stock)(?:\/.*)?$/, features: ["inventory"] },
  { path: /^\/api\/analytics(?:\/.*)?$/, features: ["analytics", "emr"] },
  { path: /^\/api\/whatsapp\/(?:test|send-patient)\/?$/, features: ["reminders"], methods: ["POST"] },
  { path: /^\/api\/(?:follow-up-calls|reception\/follow-up-patients)(?:\/.*)?$/, features: ["reminders", "emr"] },
  { path: /^\/api\/reception\/(?:patients|appointments)\/[^/]+\/reports\/?$/, features: ["reports"], methods: ["POST"] },
  { path: /^\/api\/patients\/[^/]+\/extract-lab-results\/?$/, features: ["report_extraction"], methods: ["POST"] },
  { path: /^\/api\/patients\/[^/]+\/ocr-pilot\/reports\/?$/, features: ["reports"], methods: ["GET", "HEAD"] },
  { path: /^\/api\/(?:documents(?:\/[^/]+)?|patients\/[^/]+\/(?:documents(?:\/[^/]+\/file)?|reports\/[^/]+|ocr-original\/[^/]+\/[^/]+\/file))\/?$/, features: ["reports"] },
  { path: /^\/api\/(?:online|clinician\/google)(?:\/.*)?$/, features: ["telemedicine"] },
  { path: /^\/api\/genome(?:\/.*)?$/, features: ["genomics"] },
  { path: /^\/api\/(?:program-management|patient-programs|nutrition|nutrition-plans|workouts|patient-protocols)(?:\/.*)?$/, features: ["programs"] },
  { path: /^\/api\/mobile\/ai-chat\/?$/, features: ["patient_portal", "ai"] },
  { path: /^\/api\/mobile\/patients\/[^/]+\/(?:weight-logs|bp-logs|pregnancy-metrics)\/?$/, features: ["patient_portal", "vitals"] },
  { path: /^\/api\/(?:mobile\/(?:auth\/(?:request|login)|providers|patients\/[^/]+\/(?:water-logs|medications|medication-logs|appointments|documents)|appointments|appointments\/[^/]+|patient-documents\/[^/]+)|auth\/patient-login|auth\/patient-logout|auth\/patient-otp\/request|kiosk\/(?:lookup|(?:checkin|intake|appointment)\/[^/]+)|onboarding(?:\/[^/]+)?|onboarding-links\/[^/]+)\/?$/, features: ["patient_portal"] },
  { path: /^\/api\/patients\/[^/]+\/(?:risk-score|trimester-checklist)\/?$/, features: ["ai"] },
  { path: /^\/api\/patients\/[^/]+\/(?:extract-prescription|parse-prescription)\/?$/, features: ["ai", "consultation"] },
  { path: /^\/api\/(?:ocr\/prescription|voice\/soap-transcribe)\/?$/, features: ["ai", "consultation"] },
  { path: /^\/api\/(?:generate-image|conversations)(?:\/.*)?$/, features: ["ai"] },
  { path: /^\/api\/(?:patients\/[^/]+\/(?:visit-history|manual-prescription)|visit-history(?:\/[^/]+)?|lab-tasks(?:\/.*)?)\/?$/, features: ["consultation"], methods: ["POST", "PUT", "PATCH", "DELETE"] },
  { path: /^\/api\/(?:patients\/[^/]+\/(?:appointment-history|visit-history|medications|clinical-notes|diagnoses|lab-results|hormones|pregnancy-metrics|weight-logs|bp-logs|follicle-data|usg-data|pregnancy-episodes|deliveries|menopause|conception|pregnancy-status|consent-forms|referrals|reception-details-edit)|visit-history|medications|clinical-notes|referrals|consent-forms|icd10|surgery-care-network|lab-tasks|paper-prescription-work)(?:\/.*)?$/, features: ["emr"] },
];

export function requiredClientFeatures(method: string, path: string): readonly ClientFeature[] | null {
  const verb = method.toUpperCase();
  const rule = rules.find((rule) => rule.path.test(path.toLowerCase()) && (!rule.methods || rule.methods.includes(verb)));
  return rule?.features ?? null;
}

export function registerClientFeatureAccess(app: Express, config: Installation): void {
  app.get("/api/installation", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json(installationCapabilities(config));
  });
  app.use((req, res, next) => {
    if (config.mode === "legacy" || !/^\/api(?:\/|$)/i.test(req.path)) return next();
    const required = requiredClientFeatures(req.method, req.path);
    if (required === null) {
      res.status(403).json({ error: "This endpoint is not enabled for client installations.", code: "CLIENT_ROUTE_NOT_ENABLED" });
      return;
    }
    const disabled = required.filter((feature) => !config.features[feature]);
    if (disabled.length) {
      res.status(403).json({ error: "This feature is not included in this installation's plan.", code: "CLIENT_FEATURE_DISABLED", features: disabled });
      return;
    }
    next();
  });
}
