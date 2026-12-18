import { getEnv } from "../env";

/** Clover's North America addresses (the shop is in the US). */
export function cloverUrls() {
  const sandbox = getEnv().CLOVER_ENV === "sandbox";
  return {
    authorize: sandbox ? "https://sandbox.dev.clover.com/oauth/v2/authorize" : "https://www.clover.com/oauth/v2/authorize",
    api: sandbox ? "https://apisandbox.dev.clover.com" : "https://api.clover.com",
  };
}

/** Where Clover sends the shop owner back after she approves the app. Must be listed in the Clover app's settings. */
export const callbackUrl = () => `${getEnv().APP_URL.replace(/\/$/, "")}/api/v1/clover/callback`;
