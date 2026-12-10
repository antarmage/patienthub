import type { Pool } from "pg";
import { logger } from "./lib/logger";

// Shared by the JS check and the SQL (POSIX ARE) check, so keep to syntax both accept.
export const POSITIVE_UPT_TEXT = "(^|[^a-z])(upt|urine pregnancy test|pregnancy test)\\s*[:=]?\\s*(\\+|positive|pos([^a-z]|$))|(positive|\\+ve)\\s*(upt|urine pregnancy test|pregnancy test)";
export const UPT_TEST_NAME = "(^|[^a-z])(upt|urine pregnancy|pregnancy test)";
export const POSITIVE_RESULT = "^\\s*(\\+|positive|pos([^a-z]|$))";
// A positive test is treated as a current pregnancy for this long.
const PREGNANCY_WINDOW_DAYS = 280;

export function isPositiveUptText(text: string | null | undefined): boolean {
  return !!text && new RegExp(POSITIVE_UPT_TEXT, "i").test(text);
}

const UPDATE_SQL = `
  UPDATE patients p SET pregnancy_status = 'pregnant'
  WHERE coalesce(p.pregnancy_status, '') IN ('', 'active')
    AND ($1::int IS NULL OR p.id = $1)
    AND (
      EXISTS (
        SELECT 1 FROM visit_history v
        WHERE v.patient_id = p.id AND v.date >= current_date - ${PREGNANCY_WINDOW_DAYS}
          AND (coalesce(v.chief_complaint, '') || ' ' || coalesce(v.subjective, '')) ~* '${POSITIVE_UPT_TEXT}'
      )
      OR EXISTS (
        SELECT 1 FROM lab_results r
        WHERE r.patient_id = p.id AND r.date >= current_date - ${PREGNANCY_WINDOW_DAYS}
          AND r.test_name ~* '${UPT_TEST_NAME}'
          AND coalesce(r.results->>'rawValue', r.status, '') ~* '${POSITIVE_RESULT}'
      )
    )
  RETURNING p.id`;

export async function markPregnantIfUptPositive(pool: Pick<Pool, "query">, patientId?: number | null): Promise<number[]> {
  try {
    const result = await pool.query<{ id: number }>(UPDATE_SQL, [patientId ?? null]);
    return result.rows.map((row) => row.id);
  } catch (error) {
    logger.error({ err: error }, "Positive UPT pregnancy sync failed");
    return [];
  }
}
