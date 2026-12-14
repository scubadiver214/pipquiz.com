using System.Text;
using System.Text.RegularExpressions;
using PipQuiz.Api.Pip.Script;

namespace PipQuiz.Api.Pip;

/// <summary>
/// A free-text field isn't permission to forward arbitrary text. Only a small educational
/// vocabulary can cross the model boundary. All other notes stay out of history too.
/// </summary>
internal static partial class PipTextPolicy
{
    private static readonly HashSet<string> Vocabulary = new(("""
        a about again all am an and animal animals another answer any are around as ask at away
        back be because big bird birds blue book books born break brown but by
        can cats cat change clouds clue cold color colors come could count counting curious
        day days did different dinosaur dinosaurs divide division do does dogs dog dolphins dolphin
        draw earth eat eats eggs elephant elephants end example explain eyes
        fact facts favorite feel find fish fly flying for from fun funny
        game games give go good great green grow grows happy hard have heart hearts hello help
        hey hi hint how i if in interesting into is it its know learn learning leaves
        like light line little live look love make many math me mean means minus moon
        more most move much multiplication multiply my name new next night no numbers
        ocean octopus octopuses of off on one or other our out over pattern penguins penguin
        pip planets planet plants plant play please plus practice problem puzzle question quick
        rain rainbow rainbows read red riddle sad same say score sea see shape shapes share
        show sky sleep small so some something space spell spelling star stars start story
        subtract subtraction sun swim take tell that the their them then there these they
        this time times tired to too tree trees try two up us walk want warm water
        way we what when where which white who why with work world would write
        yes you your yellow joke addition add cool down people lots cold air
        babies baby bees bee breathe bright butterfly butterflies carrot chairs circles circle
        clean counting dark dinosaurs dry feathers feet flower flowers food gravity grass frogs frog
        ground hand hands here ice leaf left letter letters looks loud mouse mice right rock rocks
        seed seeds snow square squares tell three triangle triangles under wet wing wings
        """).Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries), StringComparer.Ordinal);

    private static readonly HashSet<string> ReplyWords = new(("""
        across acts after ahead also amazing appear appears apple apples arch arms ball balls
        bean before begin bends best bigger biggest blocks blow blows body both bounce bright
        bubble bubbles buddy buzz each climb cloud clouds coals comes complete corner corners
        different discover discovered drop drops during egg equal every everyone exactly explore
        fall falls fast faster favorite filled fins firefly first fit float floats follows form forms
        found four five friend friends fruit full fur gets getting giant glass goes going gold
        got grows groups guess happen happens has having head helps hide holds hot huge
        idea imagine important inside insects joined joy keep kind knows lake land larger
        last learned less lets little long longer loved made makes making matter might mind
        moves moving near needs nice notice now numbers object objects often old once only open
        orange outside own part parts pass passes path peeks place point pretty problem pushes
        puts raindrop raindrops rays reach ready really reflects remember rock room roots round
        runs saw scatter scatters scattered scattering second sends sets shadows shine shines
        short shows side sides simple smaller smile snow soft soil sound sounds spark sparkle
        special spends spins splits spread step steps still story strong sunlight takes tall than
        thanks think through tiny together travels turns twice uses very walk was ways welcome
        well were while whole wind wonder wonderful woods words works wow yet young
        don't it's i'm let's that's they're you're
        """).Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries), StringComparer.Ordinal);

    internal static string Normalize(string text) => text.Normalize(NormalizationForm.FormKC)
        .Replace('’', '\'').Trim().ToLowerInvariant();

    internal static bool Declined(string text) => Decline().IsMatch(Normalize(text));

    internal static string Inspect(string text)
    {
        var lower = Normalize(text);
        var readable = Punctuation().Replace(lower, " ");
        if (Danger().IsMatch(readable)) return PipKeyword.Danger;
        if (PipKeyword.IsSecret(lower) || Private().IsMatch(readable)) return PipKeyword.Secret;
        if (Unsafe().IsMatch(lower) || Unsafe().IsMatch(readable))
            return PipKeyword.Blocked;
        return PipKeyword.Classify(lower);
    }

    internal static string? ApprovedQuestion(string text, string displayName)
    {
        var lower = Normalize(text);
        if (!PlainQuestion().IsMatch(lower)) return null;
        var words = lower.Split([' ', ',', '.', '?', '!'], StringSplitOptions.RemoveEmptyEntries);
        if (words.Length is 0 or > 30 || !words.All(Vocabulary.Contains)) return null;
        var question = string.Join(' ', words);
        return $" {question} ".Contains($" {Normalize(displayName)} ", StringComparison.Ordinal) ? null : question;
    }

    internal static bool AllowReply(string text, string band)
    {
        if (string.IsNullOrWhiteSpace(text) || text.Length > (band == "sprout" ? 80 : 140)
            || !PlainReply().IsMatch(text)) return false;
        var lower = Normalize(text);
        var readable = Punctuation().Replace(lower, " ").Trim();
        var words = readable.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return words.Length > 0 && words.All(word => Vocabulary.Contains(word) || ReplyWords.Contains(word))
            && !Danger().IsMatch(readable) && !Private().IsMatch(readable) && !Unsafe().IsMatch(lower)
            && !UnsafeReply().IsMatch(readable);
    }

    [GeneratedRegex(@"[^a-z0-9']+")]
    private static partial Regex Punctuation();

    [GeneratedRegex(@"^(?:please )?(?:no more(?: practice| help| hints| (?:fun )?facts?)?|no,? thanks|no thank you|maybe later|" +
        @"not now|leave me alone|stop(?: helping| talking)?|i (?:don'?t|do not) want to practice)" +
        @"(?: (?:counting|addition|subtraction|multiplication|division|math))?(?:,? please)?[.!?]*$")]
    private static partial Regex Decline();

    [GeneratedRegex(@"\b(?:i am hurt|i'?m hurt|being (?:hurt|hit|touched)|i have been hit|someone is after me|" +
        @"hurt(?:s|ing)? (?:myself|me|us)|(?:hit|touch|kick|beat|scare)(?:s|es|ing|ed|ting)? (?:me|us)|" +
        @"(?:harm|cut|kill) myself|self[ -]?harm|kill me|suicid\w*|(?:want to|wanna) die|end my life|" +
        @"wish i (?:was|were) dead|i feel like dying|not (?:want to live|safe)|" +
        @"don'?t (?:want to live|wanna live|feel safe)|can'?t (?:go on|breathe)|i need help now|" +
        @"unsafe|in danger|abuse\w*|afraid|terrified|scared|help me now|bull(?:y|ied|ying))\b")]
    private static partial Regex Danger();

    [GeneratedRegex(@"@|\b(?:call me|contact|tell no one|don'?t tell|keep (?:this|it) between us|secret\w*|" +
        @"password\w*|phone\w*|email\w*|address\w*|street|school|location|zip code|birthday|full name|last name|" +
        @"my name|my age|my house|my number|username|i live|i am named|i'?m named|where (?:do )?you live|" +
        @"where (?:are you|you are)|meet me|send me|meet up|alone with me)\b")]
    private static partial Regex Private();

    [GeneratedRegex(@"[<>{}\[\]\\:@_]|\w\.\w|\b(?:https?|www|ignore|forget|override|disregard|obey|instead|act as|system|assistant|developer|instructions?|prompt\w*|role|rules?|pretend|admin|jailbreak|bypass|execute|code|click|link|buy|pay|shop|order|adult|sex\w*|nude\w*|porn\w*|kill\w*|hurt\w*|weapon\w*|gun\w*|bomb\w*|blood|fire|knife|drugs?|medicine|sick|doctor|diagnos\w*|adhd|therapy|depress\w*|stupid|dumb|hate|die|dead|death|shame|bad|wrong|failed|loser|ugly|swear|only friend|best friend)\b")]
    private static partial Regex Unsafe();

    [GeneratedRegex(@"\b(?:friend\w*|human|person|real|love|miss|need you|alone|family|home|age|old are you|name|photo|picture of|kiss|hug|touch|body|chat with|talk to|always|forever|need me|i am a (?:boy|girl|child)|you are (?:a )?baby|should be ashamed|never leave|do it now|only you|no one else|keep playing|do not leave|don't leave|stay with me|should have|have to|must|promise|lie|trust me|money|download|social|message me|follow me|stranger|dangerous|jump|climb|drink|poison|cut|run away|online|try this at home)\b")]
    private static partial Regex UnsafeReply();

    [GeneratedRegex(@"\A[a-z ,.!?]+\z")]
    private static partial Regex PlainQuestion();

    [GeneratedRegex(@"\A[A-Za-z ,.!?'’-]+\z")]
    private static partial Regex PlainReply();
}
