import { publicPageHeaders } from "@dustinedwards/site-runtime/edge-cache";
import { BUSINESS_ADDRESS, BUSINESS_NAME } from "@dustinedwards/site-runtime/business";
import type { Route } from "./+types/privacy";
import {
  CONTACT_EMAIL,
  pageHead,
  PRIVACY_PATH,
  PRIVACY_REVIEWED,
  SITE_NAME,
  titled,
} from "~/lib/site";

// What the site stores or sends, as the code does it.

export const headers = () => publicPageHeaders();

export const meta: Route.MetaFunction = () =>
  pageHead({
    path: PRIVACY_PATH,
    title: titled("Privacy"),
    description: `What ${SITE_NAME}'s site stores and sends.`,
  });

export default function Privacy() {
  return (
    <section className="cap-page ig-page">
      <h1 className="ig-title">Privacy</h1>
      <div className="ig-statement">
        <p>
          {SITE_NAME} is run by {BUSINESS_NAME}, {BUSINESS_ADDRESS}. This site has no accounts, ads
          or cookies.
        </p>
        <h2>The mailing list</h2>
        <ul>
          <li>
            When you join, the site stores your email address, the time you asked, the time you
            confirmed, and a random code that makes your unsubscribe link work.
          </li>
          <li>
            The site sends one confirmation email to the address you typed, through Cloudflare. The
            link in it works once and expires after 7 days.
          </li>
          <li>
            When you unsubscribe, the site keeps your address and the time you left, so a later
            signup by someone else cannot put you back on the list.
          </li>
          <li>
            The form counts posts from each network address for one minute to stop abuse. That count
            is not stored with your email address.
          </li>
          <li>
            To have your address deleted, write to{" "}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </li>
        </ul>
        <h2>Everything else</h2>
        <ul>
          <li>
            Cloudflare serves the site and counts page views with Cloudflare Web Analytics, which
            sets no cookie and does not follow visitors from site to site.
          </li>
          <li>
            The light and dark button saves your choice in your browser's local storage. It never
            leaves your device.
          </li>
          <li>
            A page that does not exist is counted by its address, the site it came from and the day.
            The search part of the address is not kept.
          </li>
          <li>
            The site's database, the mailing list included, is backed up every night to storage only{" "}
            {BUSINESS_NAME} can read.
          </li>
          <li>
            Mail to the studio's addresses, hello@indgamers.com among them, passes through
            Cloudflare Email Routing to {BUSINESS_NAME}'s inbox.
          </li>
          <li>
            Games on Roblox are played on Roblox, under Roblox's own privacy policy. This site gets
            nothing from your Roblox account.
          </li>
        </ul>
        <p>Last reviewed {PRIVACY_REVIEWED}.</p>
      </div>
    </section>
  );
}
