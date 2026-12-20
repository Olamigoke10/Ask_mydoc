import "server-only";

/** Reads a required environment variable, with a message that says how to fix it locally and when deployed. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing environment variable ${name}. ` +
        "Locally: add it to .env.local (see .env.example) and restart the dev server. " +
        "Deployed: add it in your host's environment variable settings (on Vercel: Settings → Environment Variables, " +
        "for the Production and Preview environments), then redeploy.",
    );
  }
  return value;
}
