import {
  accessibilityStatement,
  ACCESSIBILITY_PATH,
} from "@drdustinedwards/site-helpers/accessibility";
import { markup } from "capsomer/behavior/trusted-html";
import { publicPageHeaders } from "@dustinedwards/site-runtime/edge-cache";
import type { Route } from "./+types/accessibility";
import { ACCESSIBILITY_REVIEWED, CONTACT_EMAIL, pageHead, SITE_NAME, titled } from "~/lib/site";

// The network's shared statement (Prelum) with this site's facts.

export const headers = () => publicPageHeaders();

const statement = accessibilityStatement({
  siteName: SITE_NAME,
  contact: { href: `mailto:${CONTACT_EMAIL}`, label: CONTACT_EMAIL },
  date: ACCESSIBILITY_REVIEWED,
  capsomer: true,
  links: "underline",
});

export const meta: Route.MetaFunction = () =>
  pageHead({
    path: ACCESSIBILITY_PATH,
    title: titled(statement.title),
    description: statement.description,
  });

export default function Accessibility() {
  return (
    <section className="cap-page ig-page">
      <h1 className="ig-title">{statement.title}</h1>
      <div className="ig-statement" dangerouslySetInnerHTML={markup(statement.html)} />
    </section>
  );
}
