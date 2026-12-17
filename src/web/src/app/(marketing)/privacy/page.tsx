import { siteDesign } from "@/server/siteDesign";
import { isNori } from "@/server/design";
import type { Metadata } from "next";
import Link from "next/link";
import Box from "@mui/material/Box";
import InfoPage from "../_components/InfoPage";

export const metadata: Metadata = {
  title: "Privacy notice · PipQuiz",
  description:
    "What PipQuiz saves about your family, how game progress and Pip history work, and how to review or delete a child’s profile.",
};

export default async function PrivacyPage() {
  return (
    <InfoPage>
      <h1>Privacy notice</h1>
      <Box component="p" sx={{ color: "secondary.main", fontWeight: 700 }}>
        Draft · December 13, 2026
      </Box>
      <p>
        A parent or guardian manages the family account. Children play under profiles you
        create. PipQuiz has no ads, public profiles or chat between players.
      </p>

      <h2>What we save about your family</h2>
      <p>
        We store your display name, email address and a one-way hash of your password.
        For each child, you choose a display name and an age band.
        A nickname works. We don’t ask for a birth date, school, photo or diagnosis.
      </p>
      <p>
        We save game settings, avatar choices, answers, hints, play times and stars to
        resume games and show progress. People using the same family account can see the
        family scoreboard. Detailed progress reports are available in parent mode.
      </p>

      <p>
        A thumbs-up or thumbs-down on a hint saves the game, the clue and the rating.
        The admin dashboard counts these votes without attaching a name or player profile.
      </p>

      <h2>Conversations with Pip</h2>
      <p>
        Pip is an optional game companion. By default, we save conversations and help
        history for 30 days. In Pip settings, you can choose 7, 30 or 90 days, stop saving
        new history or turn Pip off. You can review and delete earlier entries in Pip history.
      </p>
      <p>
        Typing, microphone access and AI conversations are off by default. On supported
        devices, dictation turns speech into text locally. Your child decides whether
        to send the text. If AI is available and you enable it, an outside service may receive a
        screened version of the question, a reading level and the topic to help Pip reply.
      </p>

      <h2>What stays in your browser</h2>
      {await isNori() && siteDesign() === "compare" && (
        <p>
          A separate cookie remembers the design preview for this browser session.
          It contains only the design name. Opening the site with ?design=classic clears it.
        </p>
      )}
      <p>
        A cookie keeps this browser signed in for two weeks and renews with use.
        Choose Play as before handing the device to a child. Switching back to parent
        requires your password. On a shared device, sign out when you’re done.
      </p>
      <p>
        Your browser saves your place in the tour and your Pips Math Puzzle progress.
        Pattern Lab saves guest games in the browser and a selected child’s progress to
        their profile. Guests using the same browser share game saves.
      </p>
      <p>
        PipQuiz Help matches questions in your browser. This tab remembers the last 20
        Help topics and whether the panel is open. Your search words stay on your device
        and aren’t saved in the chat. Choose Clear chat to remove the topics.
      </p>

      <h2>How we run the site and send email</h2>
      <p>
        Our hosting provider processes site requests and stores account and game data.
        We use IP addresses to limit repeated requests and record the IP address and email
        used for password recovery.
      </p>
      <p>
        Our email provider delivers account messages and, if you opt in, weekly reports
        with your selected children’s display names and progress. The contact form sends
        your email address, message and any name you provide to our support inbox.
      </p>

      <h2>How to review or delete information</h2>
      <p>
        Sign in and open <Link href="/account">Account</Link> to edit or delete a child’s
        profile, view progress or change email settings. Deleting a profile removes its
        saved progress from your account. Choose “Delete this account” to remove all
        profiles and the parent account. To remove browser saves, clear PipQuiz site data
        on each device.
      </p>
      <p>
        <Link href="/contact">Contact us</Link> with privacy questions or requests to review,
        delete or stop collecting your child’s information. Please leave passwords and
        sensitive details out of your message.
      </p>
    </InfoPage>
  );
}
