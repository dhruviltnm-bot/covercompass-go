/**
 * The demo accounts (2026-11-10, project owner) and passwords. The demo accounts below sign in with
 * one shared password; since 2026-11-17 people invited in the demo can sign in too, with the password
 * they chose when accepting (`mockApi.ts` finds the person). No password is ever stored: only a
 * salted PBKDF2-SHA256 hash, checked in the browser with the Web Crypto API.
 *
 * This keeps casual visitors out of the demo. It is not real security: with no backend, the demo data
 * ships with the site. For real protection, password-protect the hosting itself.
 *
 * To change the password: pick a new one and regenerate SALT and HASH (same 210,000 iterations), e.g.
 *   python -c "import hashlib,secrets;s=secrets.token_hex(16);print(s);print(hashlib.pbkdf2_hmac('sha256',b'NEW-PASSWORD',bytes.fromhex(s),210000).hex())"
 */

export interface DemoAccount {
  id: string;
  email: string;
  full_name: string;
  job_title: string;
}

/**
 * The example brokerage's people who sign in with the shared password. Since 2026-11-20 (project
 * owner) all of them are its Broker Account Owners, with full access. Their place in the brokerage
 * (role, access) is in the demo data, `mock/team.ts`. Anyone invited later signs in with the
 * password they chose when accepting their invite.
 */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  { id: "a1d3c0de-0000-4000-8000-00000000000a", email: "james@covercompass.co.uk", full_name: "James", job_title: "Commercial Broker" },
  { id: "a1d3c0de-0000-4000-8000-00000000000b", email: "roger@covercompass.co.uk", full_name: "Roger", job_title: "Commercial Broker" },
  { id: "a1d3c0de-0000-4000-8000-00000000000c", email: "daniel@covercompass.co.uk", full_name: "Daniel", job_title: "Commercial Broker" },
  // 2026-11-23: an owner of his own, so the team stops signing in as Roger.
  { id: "a1d3c0de-0000-4000-8000-00000000000e", email: "jeevan@covercompass.co.uk", full_name: "Jeevan", job_title: "Commercial Broker" },
];

/**
 * The example underwriter organisation's people (2026-11-18): Sophie is its Underwriter Account
 * Owner, Liam an underwriter she invited. Their place in it is in the demo data (`mock/team.ts`).
 */
export const UNDERWRITER_DEMO_ACCOUNTS: DemoAccount[] = [
  { id: "a1d3c0de-0000-4000-8000-0000000000d1", email: "sophie@northgateunderwriting.co.uk", full_name: "Sophie", job_title: "Head of Underwriting" },
  { id: "a1d3c0de-0000-4000-8000-0000000000d2", email: "liam@northgateunderwriting.co.uk", full_name: "Liam", job_title: "Underwriter" },
];

/** The platform admin (2026-11-17): creates broker and underwriter accounts. Same shared password. */
export const PLATFORM_ADMIN: DemoAccount = {
  id: "a1d3c0de-0000-4000-8000-0000000000ad",
  email: "admin@covercompass.co.uk",
  full_name: "Platform Admin",
  job_title: "Cover Compass administrator",
};

/** Accounts the shared password works for, until they choose their own. */
const SHARED_PASSWORD_IDS = new Set([
  PLATFORM_ADMIN.id,
  ...DEMO_ACCOUNTS.map((a) => a.id),
  ...UNDERWRITER_DEMO_ACCOUNTS.map((a) => a.id),
]);

/** The demo accounts share one password (project owner's choice). */
const SALT = "6a066b35065cad63d41b9031ac16038a";
const HASH = "eb3c0b1ef8aee10250d10b452c287167655d428953dc9c101262e7d297df5c76";
const ITERATIONS = 210_000;

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

async function hashPassword(password: string, salt: string = SALT): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: hexToBytes(salt), iterations: ITERATIONS },
    key,
    256,
  );
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * A password a broker chose with Change password (2026-11-17), per account: its own random salt and
 * hash, never the password. Kept under its own key, apart from the demo data, so Reset demo data
 * doesn't undo it. It lives in this browser only: anywhere else the shared password still works.
 */
const PASSWORDS_KEY = "covercompass-go.passwords";

type StoredPasswords = Record<string, { salt: string; hash: string }>;

function readPasswords(): StoredPasswords {
  try {
    return (JSON.parse(localStorage.getItem(PASSWORDS_KEY) ?? "{}") as StoredPasswords) ?? {};
  } catch {
    return {};
  }
}

/**
 * True when this password is the account's current one: its own if it has chosen one, else the
 * shared password for the demo accounts. Someone invited later always has their own.
 */
export async function passwordMatches(accountId: string, password: string): Promise<boolean> {
  const own = readPasswords()[accountId];
  if (own) return (await hashPassword(password, own.salt)) === own.hash;
  const shared = (await hashPassword(password)) === HASH;
  return shared && SHARED_PASSWORD_IDS.has(accountId);
}

/** Do the same work as a real check, so an unknown email takes as long as a wrong password. */
export async function wastePasswordCheck(password: string): Promise<void> {
  await hashPassword(password);
}

/** Store a new password for this account (new random salt). Throws if the browser won't store it. */
export async function setAccountPassword(accountId: string, password: string): Promise<void> {
  const salt = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const hash = await hashPassword(password, salt);
  const passwords = readPasswords();
  passwords[accountId] = { salt, hash };
  localStorage.setItem(PASSWORDS_KEY, JSON.stringify(passwords));
}

/** Change password: false when the current password is wrong. Throws if the browser won't store it. */
export async function changeAccountPassword(accountId: string, currentPassword: string, newPassword: string): Promise<boolean> {
  if (!(await passwordMatches(accountId, currentPassword))) return false;
  await setAccountPassword(accountId, newPassword);
  return true;
}

/**
 * "View as" (2026-11-17, project owner): every demo account can switch between the broker's view and
 * the placement desk's (the underwriting side), from the profile menu. Kept per browser.
 */
export type DemoView = "broker" | "desk";
const VIEW_KEY = "covercompass-go.view";

export function demoView(): DemoView {
  try {
    return localStorage.getItem(VIEW_KEY) === "desk" ? "desk" : "broker";
  } catch {
    return "broker";
  }
}

export function setDemoView(view: DemoView): void {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    // Storage blocked: the view can't be kept, so it stays as it was.
  }
}
