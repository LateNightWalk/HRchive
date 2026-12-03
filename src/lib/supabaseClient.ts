import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabasePublishableKey = import.meta.env
  .VITE_SUPABASE_PUBLISHABLE_KEY as string;

const rememberPreferenceKey = "hrchive-remember-workstation";
let rememberWorkstation =
  typeof window !== "undefined" &&
  window.localStorage.getItem(rememberPreferenceKey) === "true";

const authStorage = {
  getItem(key: string) {
    if (typeof window === "undefined") return null;
    const storage = rememberWorkstation ? window.localStorage : window.sessionStorage;
    return storage.getItem(key);
  },
  setItem(key: string, value: string) {
    if (typeof window === "undefined") return;
    const storage = rememberWorkstation ? window.localStorage : window.sessionStorage;
    storage.setItem(key, value);
  },
  removeItem(key: string) {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  },
};

export function setRememberWorkstation(remember: boolean) {
  rememberWorkstation = remember;
  if (typeof window !== "undefined") {
    if (remember) {
      window.localStorage.setItem(rememberPreferenceKey, "true");
    } else {
      window.localStorage.removeItem(rememberPreferenceKey);
    }
  }
  if (!remember && typeof window !== "undefined") {
    const projectRef = new URL(supabaseUrl).hostname.split(".")[0];
    window.localStorage.removeItem(`sb-${projectRef}-auth-token`);
  }
}

export function isRememberWorkstationEnabled() {
  return rememberWorkstation;
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: { storage: authStorage },
});
