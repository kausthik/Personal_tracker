import client from "prom-client";

export const leaderboardViews = new client.Counter({
  name: "leaderboard_views_total",
  help: "Number of times a leaderboard page was rendered",
  labelNames: ["category"],
});