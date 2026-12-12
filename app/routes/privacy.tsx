import { privacyPolicy } from "@drdustinedwards/site-helpers/privacy";
import { publicPageHeaders } from "@dustinedwards/site-runtime/edge-cache";
import { BUSINESS_ADDRESS, BUSINESS_NAME } from "@dustinedwards/site-runtime/business";
import { LegalDoc } from "capsomer/react/legal-doc";
import type { Route } from "./+types/privacy";
import {
  CONTACT_EMAIL,
  pageHead,
  PRIVACY_PATH,
  PRIVACY_REVIEWED,
  SITE_NAME,
  titled,
} from "~/lib/site";

// The network's one privacy page (Prelum's privacyPolicy) with this site's facts.

export const headers = () => publicPageHeaders();

export const meta: Route.MetaFunction = () =>
  pageHead({
    path: PRIVACY_PATH,
    title: titled("Privacy"),
    description: `What ${SITE_NAME}'s site stores and sends.`,
  });

const policy = privacyPolicy({
  site: SITE_NAME,
  host: "indgamers.com",
  email: CONTACT_EMAIL,
  updated: PRIVACY_REVIEWED,
  operator: BUSINESS_NAME,
  address: BUSINESS_ADDRESS,
  // wrangler.jsonc.example: logs on, traces off.
  traces: 0,
  features: [
    {
      id: "mailing-list",
      title: "The mailing list",
      blocks: [
        [
          "When you join, the site stores your email address, the time you asked, the time you confirmed, and a random code that makes your unsubscribe link work.",
          "The site sends one confirmation email to the address you typed. The link in it works once and expires after 7 days.",
          "When you unsubscribe, the site keeps your address and the time you left, so a later signup by someone else cannot put you back on the list.",
          "The form counts posts from each network address for one minute to stop abuse. That count is not stored with your email address.",
        ],
      ],
    },
    {
      id: "email",
      title: "Writing to the studio",
      blocks: [
        `Mail to the studio's addresses, ${CONTACT_EMAIL} among them, passes through Cloudflare Email Routing to ${BUSINESS_NAME}'s inbox.`,
      ],
    },
    {
      id: "roblox",
      title: "Games on Roblox",
      blocks: [
        "Games on Roblox are played on Roblox, under Roblox's own privacy policy. This site gets nothing from your Roblox account.",
      ],
    },
  ],
  choices: [
    `To have your address deleted, write to [${CONTACT_EMAIL}](mailto:${CONTACT_EMAIL}).`,
  ],
  retention: [
    "Your email address and the dates on it: until you ask to have it deleted. After you unsubscribe the address stays, marked as left, so no one can add it again without your confirmation.",
  ],
});

export default function Privacy() {
  return (
    <section className="cap-page ig-page">
      <LegalDoc title={policy.title} updated={policy.updated} sections={policy.sections} />
    </section>
  );
}
