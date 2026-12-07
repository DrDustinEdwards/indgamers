import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("games", "routes/games.tsx"),
  route("games/:slug", "routes/games.$slug.tsx"),
  route("devlog", "routes/devlog.tsx"),
  route("devlog/feed.xml", "routes/devlog.feed.ts"),
  route("devlog/:slug", "routes/devlog.$slug.tsx"),
  route("subscribe", "routes/subscribe.tsx"),
  route("subscribe/confirm", "routes/subscribe.confirm.tsx"),
  route("unsubscribe", "routes/unsubscribe.tsx"),
  route("accessibility", "routes/accessibility.tsx"),
  route("privacy", "routes/privacy.tsx"),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("llms.txt", "routes/llms.ts"),
  route("health", "routes/health.ts"),
  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
