import type { Audience } from "../tour/Tour";

type Link = { label: string; href: string };
type Answer = { question: string; text: string; links: Link[] };

const home = { label: "PipQuiz home", href: "/" };
const account = { label: "Open Account", href: "/account" };
const login = { label: "Log in", href: "/login" };
const register = { label: "Get started", href: "/register" };
const players = { label: "Choose a player", href: "/account#children" };
const hub = { label: "Go to hub", href: "/hub" };
const settings = { label: "Pip settings", href: "/account#pip-settings" };
const contact = { label: "Contact us", href: "/contact" };
const lab = { label: "Pattern Lab", href: "/bonus/pattern-lab" };
const puzzle = { label: "Pips Math Puzzle", href: "/bonus/pips-math-puzzle" };

const activities = {
  math: ["Pirate Math", /\b(math|maths|pirate|coins|addition|subtraction|multiplication|division)\b/],
  shapes: ["Shape Shop", /\b(shapes?|shadows?|colou?rs?|geometry|polygons?)\b/],
  focus: ["Focus Find", /\b(focus|attention)\b/],
  memory: ["Memory Garden", /\b(memory|remember)\b/],
  logic: ["Logic Lagoon", /\b(logic|maze|lagoon)\b/],
  pencil: ["Pencil Path", /\b(pencil|trace|tracing)\b/],
  hands: ["Both Hands", /\bhands?\b/],
  kindness: ["Kindness Table", /\b(kindness|manners)\b/],
  story: ["Story Dock", /\b(story|stories)\b/],
  stopgo: ["Stop and Go", /\bstop (and )?go\b/],
} as const;

// Match the most specific destinations first. A search selects a prepared question.
// It is never used as a URL, rendered in the transcript or sent to Pip.
const topics = {
  weekly: /\b(weekly|notification\w*|unsubscribe|newsletter|email reports?|report emails?)\b/,
  lab: /\b(patterns?|lab|tiles?)\b/,
  puzzle: /\b(pips? math|math puzzle|finale|products?)\b/,
  bonus: /\b(bonus|guest|without (an? )?(account|login|signing)|free games?)\b/,
  history: /\b(history|transcripts?|saved (chats?|messages?)|delete.*(chat|message))\b/,
  typing: /\b(typ(e|ed|ing)|permissions?|microphone|mic|ai|dictat\w*|voice|free text|send a message)\b/,
  pipSettings:
    /\b(hide|quiet|turn (off|on) pip|disable pip|enable pip|motion|animations?|pips? settings|appearances?|reminders?)\b/,
  talk: /\b(talk|chat|speak|conversation\w*|messages?|fun facts?)\b/,
  clues: /\b(hints?|clues?|lesson\w*|ask pip|stuck|coach\w*|practice with pip|break|pause)\b/,
  password: /\b(passwords?|reset|recover\w*|forgot\w*)\b/,
  contact: /\b(contact|support|bug|issue|problem|broken|send feedback|human)\b/,
  verify: /\b(verif\w*|confirm\w*|resend|email)\b/,
  logout: /\b(log ?out|logged out|sign ?out|session)\b/,
  tour: /\b(tour|video|walkthrough|how (does pipquiz |it )works?)\b/,
  reports: /\b(progress|reports?|dashboard|scores?|stats?|results?|performance|accuracy)\b/,
  avatar: /\b(avatars?|dress|outfits?|studio|costumes?)\b/,
  stars: /\b(stars?|badges?|rewards?|scoreboard|leaderboard|points?)\b/,
  privacy: /\b(privacy|data|private|safe|safety|what does pipquiz save)\b/,
  home: /\b(home|homepage|about us)\b/,
  players: /\b(players?|switch|children|child|kids?|profiles?|play as|sound|calm|age)\b/,
  setup: /\b(register|registration|sign ?up|create|join|get started|set ?up)\b/,
  account: /\b(account|parent|settings|log ?in|sign ?in)\b/,
};

export type Topic = keyof typeof topics | keyof typeof activities | "games" | "unknown";

export function matchTopic(query: string): Topic {
  const words = query
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  for (const [key, pattern] of Object.entries(topics)) if (pattern.test(words)) return key as Topic;
  for (const [key, [, pattern]] of Object.entries(activities)) if (pattern.test(words)) return key as Topic;
  if (/\b(hub|games?|play|activities|activity|levels?|today|start|begin|practice)\b/.test(words))
    return "games";
  return /\bpip\b/.test(words) ? "talk" : "unknown";
}

export function isTopic(value: unknown): value is Topic {
  return (
    typeof value === "string" &&
    (value === "unknown" ||
      value === "games" ||
      Object.hasOwn(topics, value) ||
      Object.hasOwn(activities, value))
  );
}

export function answer(topic: Topic, audience: Audience): Answer {
  const guest = audience === "guest";
  const ready = audience === "verified";
  const verified = ready || audience === "setup";
  const reply = (question: string, text: string, ...links: Link[]) => ({ question, text, links });
  const parent = (question: string, text: string, link: Link) =>
    guest
      ? reply(question, "Ask a grown-up to log in first. " + text, login, register)
      : !verified
        ? reply(question, "First confirm the email address in Account. " + text, account)
        : reply(question, text, link);
  const player = (question: string, text: string, link: Link) =>
    ready
      ? reply(question, text, link)
      : parent(question, "In Account, add a child or choose Play as. " + text, players);

  switch (topic) {
    case "games":
      return ready
        ? reply(
            "Where are the games?",
            "The hub has two picks for today. Scroll to All activities for every game, then choose a ready level.",
            hub,
            { label: "All activities", href: "/hub#activity-grid" },
          )
        : reply(
            "Where are the games?",
            "Try a bonus puzzle right away. For games with saved stars, a grown-up can set up a player in Account.",
            { label: "Bonus games", href: "/#bonus-games" },
            guest ? register : account,
          );
    case "bonus":
      return reply(
        "Can I play without an account?",
        "Yes! Match a picture with tiles or solve a math puzzle. Both games work for guests.",
        lab,
        puzzle,
      );
    case "lab":
      return reply(
        "Where is Pattern Lab?",
        "Open Pattern Lab in Bonus games. Turn the tiles and arrange them to match the picture.",
        lab,
      );
    case "puzzle":
      return reply(
        "Where is Pips Math Puzzle?",
        "Look in Bonus games. Find the sum or product in each group of tiles to reach the finale.",
        puzzle,
      );
    case "players":
      return parent(
        "How do I add or switch players?",
        "In the hub, choose Switch player to play as someone else. A parent can add or edit profiles in Account.",
        ready ? { label: "Choose a player", href: "/hub?choose=1" } : players,
      );
    case "talk":
      return player(
        "How do I chat with Pip?",
        "Tap Pip or Talk to Pip in the hub, then pick a reply. A grown-up can also allow typing in Pip settings.",
        hub,
      );
    case "typing":
      return parent(
        "How do I turn on typed messages?",
        "In Pip settings, pick a child and open Conversation permissions. Turn on Typed messages and choose Confirm permission. AI and the microphone are optional.",
        settings,
      );
    case "pipSettings":
      return parent(
        "Where are Pip’s settings?",
        "Select a child in Pip settings to turn Pip on or off, change how often Pip appears, or adjust Motion and audio.",
        settings,
      );
    case "history":
      return parent(
        "Where is Pip’s chat history?",
        "In Pip history, select the child to review or delete saved conversations and game help.",
        { label: "Pip history", href: "/account#pip-history" },
      );
    case "clues":
      return player(
        "How do I get a clue?",
        "During a game, choose Ask Pip when it’s available. A grown-up can turn on Educational hints in Pip settings. For a pause, use the game’s Break button.",
        settings,
      );
    case "reports":
      return parent(
        "Where can I see progress?",
        "In Account, choose View progress under Parent Dashboard. Switch to parent with your password if a child is playing, then pick a player and date range.",
        { label: "Parent Dashboard", href: "/account/reports" },
      );
    case "weekly":
      return parent(
        "How do I change weekly emails?",
        "Open the Parent Dashboard and open Weekly email settings. Choose whether to receive reports, then save your preferences.",
        { label: "Weekly email settings", href: "/account/reports#preferences" },
      );
    case "stars":
      return player(
        "Where are my stars and badges?",
        "The hub shows badges and your best stars for each level. Choose Family stars for the family scoreboard.",
        { label: "Family stars", href: "/scoreboard" },
      );
    case "avatar":
      return player(
        "How do I dress my avatar?",
        "In the hub, choose Dress your avatar. If Avatar Studio is locked, the hub shows how many more stars you need.",
        { label: "Avatar Studio", href: "/avatar" },
      );
    case "setup":
      return guest
        ? reply(
            "How do I get started?",
            "A grown-up creates an account and confirms their email. In Account, add a child and choose Play as.",
            register,
            login,
          )
        : parent(
            "How do I get started?",
            "Add a child in Account, choose Play as, then go to the hub to pick a game.",
            players,
          );
    case "account":
      return guest
        ? reply(
            "Where do I log in?",
            "Use your parent email and password on the login page. New here? Choose Get started.",
            login,
            register,
          )
        : reply(
            "Where is my account?",
            "Account has child profiles, Pip settings, reports and sign-in options.",
            account,
          );
    case "password":
      return guest
        ? reply(
            "Forgot your password?",
            "Request a reset link using your parent email. Keep passwords out of Help.",
            { label: "Reset password", href: "/recover" },
          )
        : reply(
            "How do I change my password?",
            "In Account, open Change your password. If you forgot it, log out and choose Forgot your password? on the login page.",
            { label: "Password settings", href: "/account#password" },
          );
    case "verify":
      return guest
        ? reply(
            "How do I confirm my email?",
            "Open the link in your PipQuiz email and choose Confirm my email. Log in to request another link.",
            login,
          )
        : verified
          ? reply(
              "Is my email confirmed?",
              "Your email is confirmed. After a child plays, enter your password to switch back to parent.",
              account,
            )
          : reply(
              "How do I confirm my email?",
              "Open the link in your PipQuiz email and choose Confirm my email. You can request another link from Account.",
              account,
            );
    case "logout":
      return guest
        ? reply("Am I logged out?", "You’re logged out on this browser.", login)
        : reply("How do I log out?", "Choose Log out under Session in Account.", {
            label: "Session",
            href: "/account#session",
          });
    case "tour":
      return reply(
        "How do I watch the tour?",
        "Choose Watch the Tour on the home page. You can jump to a chapter or read the transcript.",
        home,
      );
    case "home":
      return reply(
        "Where is the home page?",
        "The PipQuiz logo takes you home from the main site. About Us tells the story behind PipQuiz.",
        home,
        { label: "About Us", href: "/about" },
      );
    case "privacy":
      return reply(
        "What does PipQuiz save?",
        "The privacy notice explains family profiles, browser saves and how to delete history.",
        { label: "Privacy notice", href: "/privacy" },
      );
    case "contact":
      return reply(
        "How do I contact support?",
        "A grown-up can send a question through Contact. Leave out passwords and private details.",
        contact,
      );
    case "unknown":
      return reply(
        "More help",
        "I couldn’t find a match. Try a game name, “switch player” or “reports”. A grown-up can also contact us.",
        contact,
      );
    default: {
      const [name] = activities[topic];
      return player(
        "Where is " + name + "?",
        "In the hub, find " + name + " under All activities and choose a ready level.",
        { label: name, href: "/play/" + topic },
      );
    }
  }
}

export function suggestions(path: string, audience: Audience, last?: Topic): Topic[] {
  if (last === "talk" || last === "typing" || last === "pipSettings")
    return (["talk", "typing", "pipSettings", "history"] as Topic[]).filter((id) => id !== last);
  if (last === "reports") return ["weekly", "stars", "history"];
  if (last === "games") return ["bonus", "math", "shapes"];
  if (last === "unknown") return ["games", "account", "contact"];
  if (path === "/account") return ["typing", "players", "reports"];
  if (path === "/account/reports") return ["weekly", "reports", "history"];
  if (path.startsWith("/play/")) return ["clues", "games", "stars"];
  if (path.startsWith("/bonus/")) return ["bonus", "games", "home"];
  if (path === "/login" || path === "/recover") return ["password", "verify", "setup"];
  if (audience === "guest") return ["games", "setup", "tour"];
  if (audience === "parent") return ["verify", "players", "bonus"];
  if (audience === "setup") return ["players", "games", "reports"];
  return ["games", "talk", "reports"];
}
