import { expect, test } from "vitest";
import { catalog, filterGames } from "./discovery";
import { games } from "../star-watch/catalog";

test("discovery uses registered skills and regular launch paths", () => {
  expect(catalog().map(game => game.href)).toEqual(games.filter(g => !g.href.startsWith("/bonus/")).map(g => g.href));
  expect(filterGames(catalog(), "All", " aRithMETic ").map(g => g.id)).toEqual(["math"]);
  expect(filterGames(catalog(), "Memory", "math")).toEqual([]);
});

test("the current player's availability, titles and scores take precedence", () => {
  expect(catalog([])).toEqual([]);
  const progress = { activityId: "new", title: "New game", bestStars: 2, levelsCleared: 1 };
  expect(catalog([progress])).toMatchObject([{ href: "/play/new", title: progress.title, progress }]);
});
