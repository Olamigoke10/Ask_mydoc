import "server-only";
import { getSupabase } from "@/lib/supabase";

export const RATE_LIMITS = {
  ask: 20, // questions per IP per hour
  upload: 10, // uploads per IP per hour
} as const;

export type RateLimitAction = keyof typeof RATE_LIMITS;

/** Best-effort client IP. On Vercel, x-forwarded-for is set by the platform. */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

/** Counts this request and returns true if it is within the hourly limit. */
export async function checkRateLimit(ip: string, action: RateLimitAction): Promise<boolean> {
  const { data, error } = await getSupabase().rpc("increment_rate_limit", {
    p_ip: ip,
    p_action: action,
    p_limit: RATE_LIMITS[action],
  });
  if (error) {
    throw new Error(`Rate limit check failed: ${error.message}`);
  }
  return data === true;
}
