// Dates mark when each change was made. Keep the newest updates first.
export const posts = [
  {
    slug: "support-conversations",
    date: "2026-12-25",
    title: "A place for ongoing support conversations",
    summary: "We’re preparing a way for parents to follow a support question from the first message through its answer.",
    paragraphs: [
      "We’re working on a support inbox that will keep a parent’s questions and replies together. Once it is available, a signed-in parent with a confirmed email address will be able to start a conversation from Contact Support and return to it later.",
      "An answer will stay with the original question, and resolved conversations will move to Archive. If the same issue comes back, a parent can reply to reopen it. This experience is still being prepared and is not available yet. In the meantime, use the Contact page to send us a message and we’ll reply by email.",
    ],
    href: "/contact",
    linkLabel: "Contact PipQuiz",
  },
  {
    slug: "pip-reads-hints-aloud",
    date: "2026-12-16",
    title: "Pip reads hints aloud",
    summary: "Children can hear a clue as they play and listen again as often as they like.",
    paragraphs: [
      "Tap Hint during a game and Pip reads the clue aloud. The words stay on screen, so your child can listen while looking at the puzzle. In Story Dock, each new clue points out a little more of the story.",
      "Missed a word? Tap Read hint again to hear the same clue. Replaying it keeps your child on the same step and uses no extra hints. You can try it together in Pattern Lab, too.",
    ],
    href: "/bonus/pattern-lab",
    linkLabel: "Try a spoken hint in Pattern Lab",
  },
  {
    slug: "harder-puzzles-for-ages-seven-to-twelve",
    date: "2026-12-14",
    title: "From counting coins to pirate arithmetic",
    summary: "A closer look at how the puzzles changed for Sprouts ages 7–9 and Scouts ages 10–12.",
    paragraphs: [
      "Pirate Math used to open with a pile of coins to count. Now a Sprout starts with a question like 8 + 5. By the third Scout level, a pirate might have to work out 9 × 8 − 17. The first answer becomes a number to hold onto for the next step.",
      "Other games ask for a different kind of stretch. In Memory Garden, a Scout can watch seven flowers light up and try to tap them back in order. In Both Hands, a Scout might see a seven-step pattern and have to tap the opposite side each time. Parents can check their child’s age group under Children on the Account page.",
    ],
    href: "/#activities",
    linkLabel: "Explore the activities",
  },
  {
    slug: "a-closer-look-at-practice",
    date: "2026-12-14",
    title: "A closer look at a week of play",
    summary: "The Parent Dashboard grew from weekly summaries to charts families can explore and download.",
    paragraphs: [
      "Which game did your child keep coming back to this week? The Parent Dashboard brings practice together across games. On December 13 we added weekly reporting and a choice for parents to receive a summary by email.",
      "The next addition was Progress charts. Parents can look at one child or the whole household, compare puzzles solved across games, and choose a period such as the last seven or thirty days. Download CSV saves the counts for anyone who wants to open them in a spreadsheet.",
    ],
    href: "/account/reports",
    linkLabel: "Open the Parent Dashboard (parent sign-in)",
  },
  {
    slug: "take-a-tour-with-pip",
    date: "2026-12-13",
    title: "A first visit with Pip",
    summary: "Families can take a guided tour before choosing their first game.",
    paragraphs: [
      "We added Watch the Tour to the home page so families can see how a visit works before setting up a player. The tour follows the path from a parent account to a child’s game and back to the parent’s view of progress.",
      "The tour has chapters, captions and a transcript. If you already know how to start a game, you can jump to the part you came for or read along at your own pace.",
    ],
    href: "/",
    linkLabel: "Find Watch the Tour on the home page",
  },
  {
    slug: "pattern-lab",
    date: "2026-12-13",
    title: "Turn a tile in Pattern Lab",
    summary: "A bonus puzzle gives families a way to try PipQuiz together as guests.",
    paragraphs: [
      "Pattern Lab starts with a target picture and a set of tiles. A tile can have the right markings and still look wrong until you turn it. Players can move and rotate the pieces while comparing their board with the target.",
      "We gave this bonus game a guest entry point. A family can open the board and play a round together before creating an account. Guest progress stays on that device, and a child playing with a profile can save progress to that profile.",
    ],
    href: "/bonus/pattern-lab",
    linkLabel: "Try Pattern Lab",
  },
  {
    slug: "a-way-back-into-your-account",
    date: "2026-12-06",
    title: "A way back into the family account",
    summary: "Password recovery lets a parent return to the account that already holds the family’s profiles.",
    paragraphs: [
      "Forgetting a password used to leave a family stuck at the login screen. We added a recovery link there so a parent can enter their account email and request a reset.",
      "The email contains a link to choose a new password. After signing in again, the parent can pick up with the child profiles they already set up.",
    ],
    href: "/recover",
    linkLabel: "Visit password recovery",
  },
  {
    slug: "a-profile-for-each-player",
    date: "2026-12-03",
    title: "One family account, a profile for each player",
    summary: "Child profiles gave each player a place to keep their own stars and progress.",
    paragraphs: [
      "One of the first pieces of PipQuiz was a simple handoff. A parent creates a child profile, chooses an age group, and selects Play as beside the child’s name. That tells PipQuiz whose turn it is.",
      "For siblings sharing a device, each child can return to their own progress. Parents manage the names and age groups together in the Children section of Account.",
    ],
    href: "/account",
    linkLabel: "View family profiles (parent sign-in)",
  },
] as const;

const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});

export function formatPostDate(date: string) {
  return dateFormat.format(new Date(date));
}
