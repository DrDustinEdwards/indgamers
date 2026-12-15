import { data } from "react-router";
import { getEnv } from "@dustinedwards/site-runtime/context";
import { publicPageHeaders } from "@dustinedwards/site-runtime/edge-cache";
import { Link } from "capsomer/react/link";
import { NewsletterSignup, type NewsletterState } from "capsomer/react/newsletter-signup";
// The sign-up's own styles and the parts it is built from: the field, the status glyph, the alert that says the answer.
import "capsomer/field.css";
import "capsomer/status.css";
import "capsomer/banner.css";
import "capsomer/form-status.css";
import "capsomer/newsletter-signup.css";
import { turnstileSiteKey } from "@dustinedwards/site-runtime/turnstile";
import { signup } from "~/lib/newsletter.server";
import { pageHead } from "~/lib/site";
import type { Route } from "./+types/subscribe";

// The form page is the same for everyone, so it is shared like the other public pages; the answer is a POST, never stored.
export const headers = () => publicPageHeaders();

export const meta: Route.MetaFunction = () =>
  pageHead({
    path: "/subscribe",
    title: "Join the mailing list | Ind[ie] Gamers",
    description:
      "Join the Ind[ie] Gamers mailing list for news, updates and playtest invitations from the studio.",
  });

export function loader({ context }: Route.LoaderArgs) {
  return { turnstileSiteKey: turnstileSiteKey(getEnv(context)) };
}

export async function action({ request, context }: Route.ActionArgs) {
  const { state, status } = await signup(getEnv(context), request);
  return data(state, { status });
}

/** The sign-up form alone, posting to /subscribe with no script: also for the home page. */
export function SubscribeForm({
  compact,
  state,
  turnstileSiteKey,
}: {
  compact?: boolean;
  state?: NewsletterState;
  turnstileSiteKey?: string | null;
}) {
  return (
    <NewsletterSignup
      action="/subscribe"
      title={compact ? "Join the mailing list" : "Your email address"}
      plain={compact}
      state={state}
      // /site.js draws the bot check into the marked box (app/site.ts); the widget's token posts with the form.
      renderForm={({ children, ...props }) => (
        <form {...props}>
          {children}
          {turnstileSiteKey ? <div data-turnstile={turnstileSiteKey} /> : null}
        </form>
      )}
      consent={
        <>
          I agree to get news, updates and playtest invitations from Ind[ie] Gamers by email and
          accept the <Link to="/privacy">privacy policy</Link>.
        </>
      }
    />
  );
}

export default function Subscribe({ actionData, loaderData }: Route.ComponentProps) {
  return (
    <section className="cap-page ig-page">
      <h1 className="ig-title">Join the mailing list</h1>
      <p>You get news, updates and playtest invitations from the studio.</p>
      <SubscribeForm state={actionData} turnstileSiteKey={loaderData.turnstileSiteKey} />
    </section>
  );
}
