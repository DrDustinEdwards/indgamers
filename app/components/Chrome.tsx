// The header and footer every page shares, as the routes and Carrel's preview draw them. Server-rendered only:
// app/site.ts wires the header's sheet and theme button.
import { SiteHeader } from "capsomer/react/site-header";
import { copyright } from "capsomer/behavior/family-footer";
import {
  BUSINESS_ADDRESS,
  BUSINESS_NAME,
  BUSINESS_PHONE,
  BUSINESS_PHONE_HREF,
} from "@dustinedwards/site-runtime/business";
import { useState, type ReactNode } from "react";
import { CONTROLLER } from "~/lib/art";
import { CONTACT_EMAIL, DEVLOG_FEED_PATH, ROBLOX_GROUP_URL, SITE_NAME } from "~/lib/site";
import { THEME_KEY } from "~/lib/theme";
import { PixelArt, Wordmark } from "./PixelArt";

/** Which sections have something published; a section with nothing in it is left out of the menus. */
export type Shelves = { games: boolean; devlog: boolean };

export function SiteChrome({
  shelves = { games: true, devlog: true },
  path = "",
  children,
}: {
  shelves?: Shelves;
  /** The page's path, so its section is marked in the header. Carrel's preview has none. */
  path?: string;
  children: ReactNode;
}) {
  return (
    <>
      <Header shelves={shelves} path={path} />
      <main id="main">{children}</main>
      <Footer shelves={shelves} />
    </>
  );
}

function Header({ shelves, path }: { shelves: Shelves; path: string }) {
  const sections = [
    ...(shelves.games ? [{ id: "games", label: "Games", href: "/games" }] : []),
    ...(shelves.devlog ? [{ id: "devlog", label: "Devlog", href: "/devlog" }] : []),
  ].map((section) => ({ ...section, current: path.startsWith(section.href) }));
  return (
    <SiteHeader
      hydrate={false}
      themeInitial="dark"
      logo={{
        href: "/",
        label: SITE_NAME,
        className: "ig-logo",
        mark: <PixelArt sprite={CONTROLLER} className="ig-logo-mark" />,
        wordmark: <Wordmark />,
      }}
      links="right"
      translucent
      sections={sections}
      extras={[{ id: "join", label: "Join the mailing list", kind: "button", href: "/subscribe" }]}
      navLabel="Site"
      themePrefKey={THEME_KEY}
      sheetTitle={SITE_NAME}
      sheetLinksLabel={null}
      sheetIcons="auto"
      skipTo="#main"
    />
  );
}

function Footer({ shelves }: { shelves: Shelves }) {
  // Read once, in a lazy initializer, so the render itself stays pure (react/purity).
  const [line] = useState(() => copyright(BUSINESS_NAME));
  return (
    <footer className="cap-site-footer">
      <div className="cap-page cap-spread ig-footer" data-align="center" data-gap="6">
        <p className="cap-site-footer-note">
          {line}
          <br />
          {BUSINESS_ADDRESS}
          <br />
          <a href={BUSINESS_PHONE_HREF}>{BUSINESS_PHONE}</a>
        </p>
        <nav className="cap-site-footer-links" data-links="quiet" aria-label="Footer">
          <a href={ROBLOX_GROUP_URL}>Roblox group</a>
          {shelves.devlog && <a href={DEVLOG_FEED_PATH}>Devlog feed</a>}
          <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
          <a href="/accessibility">Accessibility</a>
          <a href="/privacy">Privacy</a>
        </nav>
      </div>
    </footer>
  );
}
