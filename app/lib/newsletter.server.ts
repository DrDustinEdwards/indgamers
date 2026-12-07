// The mailing list, double opt-in over `subscribers` (site-runtime's ./newsletter): an address stays pending until its
// owner opens the mailed signed link, and an unsubscribed one needs that confirmation too. The cross-site check on
// every POST is site-runtime's worker, so nothing here repeats it.
import { readForm } from "@dustinedwards/site-runtime/body";
import { BUSINESS_ADDRESS, BUSINESS_NAME } from "@dustinedwards/site-runtime/business";
import { isEmail, sendEmail } from "@dustinedwards/site-runtime/email";
import { newsletter, type Confirmation } from "@dustinedwards/site-runtime/newsletter";
import {
  drizzleSubscriberStore,
  unsubscribeFlow,
} from "@dustinedwards/site-runtime/newsletter-drizzle";
import { ipKey, limit, mustStop } from "@dustinedwards/site-runtime/rate-limit";
import { indgamers } from "@dustinedwards/site-runtime/sites";
import { renderEmail, verification } from "capsomer/email";
import { subscribers } from "~/db/newsletter";
import { getDb } from "~/db/index.server";

export type { Confirmation };

const BRAND = "Ind[ie] Gamers";
const FROM = { email: "news@indgamers.com", name: BRAND };

// A public form holds an email, a consent box or a token.
const FORM_BYTES = 16 * 1024;
// Signup posts per address in a minute: the form can fill the list, and every post can mail someone. A counter that is down lets the request through.
const SIGNUP_LIMIT = 5;

const store = (env: Env) => drizzleSubscriberStore(getDb(env), subscribers);

function list(env: Env) {
  return newsletter({
    store: store(env),
    keys: [env.SUBSCRIBE_LINK_KEY],
    origin: indgamers.origin,
    async send({ email, url, token, expiresIn }) {
      if (!env.SEND_EMAIL) return false;
      const mail = renderEmail(verification, {
        brand: { name: BRAND, family: "mint" },
        to: email,
        url,
        expiresIn,
        copy: {
          subject: `Confirm your ${BRAND} mailing list signup`,
          heading: "Confirm your signup",
          intro: `Someone asked for news, updates and playtest invitations from ${BRAND} to be sent to ${email}. Confirm to start getting them.`,
          button: "Confirm signup",
          ignore: "If this was not you, ignore this message.",
        },
        footer: [BUSINESS_NAME, BUSINESS_ADDRESS],
      });
      return (
        await sendEmail(
          env.SEND_EMAIL,
          { from: FROM, to: email, ...mail },
          { secrets: [url, token] },
        )
      ).sent;
    },
  });
}

/** What the form shows (Capsomer's NewsletterSignup `state`) and the status the page answers with. */
export type SignupAnswer = {
  state: { ok: true } | { ok: false; error: string };
  status: 200 | 422 | 429 | 503;
};

const refuse = (error: string, status: 422 | 429 | 503): SignupAnswer => ({
  state: { ok: false, error },
  status,
});

/**
 * The signup form's POST. Double opt-in: this only mails the address a confirmation link, so nothing is subscribed, and
 * no earlier unsubscribe is undone, until its owner opens it. "ok" also answers an address already on the list or mailed
 * in the last few minutes (no mail goes), so the page never says whether an address is known.
 */
export async function signup(env: Env, request: Request, now = new Date()): Promise<SignupAnswer> {
  const verdict = await limit(
    env.RATE_LIMITER,
    ipKey("subscribe", request).key,
    [{ limit: SIGNUP_LIMIT, windowSeconds: 60 }],
    { onUnavailable: "allow" },
  );
  if (mustStop(verdict, "allow"))
    return refuse("Too many tries. Wait a minute and try again.", 429);

  const form = await readForm(request, FORM_BYTES);
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!isEmail(email)) return refuse("Enter a valid email address.", 422);
  // Consent is a box the person ticks: no pre-ticked box and no implied opt-in.
  if (form.get("consent") !== "on") return refuse("Tick the box to agree to the emails.", 422);

  if (!env.SEND_EMAIL || (await list(env).request(email, now)) === "unavailable")
    return refuse("Signup is not available right now. Try again later.", 503);
  return { state: { ok: true }, status: 200 };
}

/** Read only: the confirm page's GET, since mail scanners open every link. */
export function checkConfirmation(env: Env, token: string | null, now = new Date()) {
  return list(env).check(token, now);
}

export function confirmSubscription(env: Env, token: string | null, now = new Date()) {
  return list(env).confirm(token, now);
}

const unsubscribing = (env: Env) => unsubscribeFlow(getDb(env), subscribers, store(env));

/** Read only: the unsubscribe page's GET, since mail scanners open every link. */
export const checkUnsubscribe = (env: Env, token: string | null) => unsubscribing(env).check(token);

export const unsubscribe = (env: Env, token: string | null, now = new Date()) =>
  unsubscribing(env).unsubscribe(token, now);

/** The `token` field of a confirm or unsubscribe button's POST, or null when there is none or the form cannot be read. */
export async function formToken(request: Request): Promise<string | null> {
  const form = await readForm(request, FORM_BYTES).catch(() => null);
  return String(form?.get("token") ?? "") || null;
}
