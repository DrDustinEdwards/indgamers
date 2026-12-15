// The mailing list, double opt-in over `subscribers` (site-runtime's ./newsletter): an address stays pending until its
// owner opens the mailed signed link, and an unsubscribed one needs that confirmation too. The cross-site check on
// every POST is site-runtime's worker, so nothing here repeats it.
import { readForm } from "@dustinedwards/site-runtime/body";
import { BUSINESS_ADDRESS, BUSINESS_NAME } from "@dustinedwards/site-runtime/business";
import { isEmail, sendEmail } from "@dustinedwards/site-runtime/email";
import {
  newsletter,
  newsletterPages,
  type Confirmation,
} from "@dustinedwards/site-runtime/newsletter";
import {
  drizzleSubscriberStore,
  unsubscribeFlow,
} from "@dustinedwards/site-runtime/newsletter-drizzle";
import { ipKey, limit, mustStop } from "@dustinedwards/site-runtime/rate-limit";
import { verifyTurnstile } from "@dustinedwards/site-runtime/turnstile";
import { indgamers } from "@dustinedwards/site-runtime/sites";
import { renderEmail, verification } from "capsomer/email";
import { subscribers } from "~/db/newsletter";
import { getDb } from "~/db/index.server";
import { rateLimiterOf } from "~/lib/bindings.server";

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

/** The Turnstile site key when the bot check is on (both keys set), else null and the form shows no widget. */
export const turnstileSiteKey = (env: Env) =>
  env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY ? env.TURNSTILE_SITE_KEY : null;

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
    rateLimiterOf(env),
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

  // Strangers sign other people's addresses up, and those confirmation mails bounce or are reported as spam, which costs
  // the domain its sending reputation. The check runs before any mail goes.
  if (turnstileSiteKey(env)) {
    const check = await verifyTurnstile(
      String(form.get("cf-turnstile-response") ?? ""),
      env.TURNSTILE_SECRET_KEY,
      {
        remoteIp: request.headers.get("CF-Connecting-IP"),
        hostname: new URL(indgamers.origin).hostname,
      },
    );
    if (!check.ok) return refuse("The check did not pass. Try again.", 422);
  }

  if (!env.SEND_EMAIL || (await list(env).request(email, now)) === "unavailable")
    return refuse("Signup is not available right now. Try again later.", 503);
  return { state: { ok: true }, status: 200 };
}

/** The two link pages' loaders and actions (site-runtime's ./newsletter). */
export const listPages = newsletterPages({
  list,
  unsubscribing: (env: Env) => unsubscribeFlow(getDb(env), subscribers, store(env)),
  formBytes: FORM_BYTES,
});
