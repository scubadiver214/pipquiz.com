using Microsoft.Extensions.Caching.Memory;

namespace PipQuiz.Api.Pip.Script;

/// <summary>Approved read-aloud lines, shared by both reading bands.</summary>
internal static class PipFacts
{
    public const string FirstId = "fun-fact";

    public static IReadOnlyList<PipLine> Lines { get; } = new[]
    {
        // Animals
        "An octopus has three hearts!",
        "A butterfly can taste a leaf with its feet.",
        "A seahorse dad carries the eggs in a pouch until the babies hatch.",
        "Soft edges on their feathers help owls fly almost without a sound.",
        "Penguins use their wings like flippers to swim underwater.",
        "Most frogs start life in water as tadpoles with tails.",
        "A whale breathes air through a blowhole on top of its head.",
        "A bat is a mammal that can fly by flapping its wings.",
        "A snail moves on one big, stretchy foot.",
        "A spider has eight legs. An ant has six.",
        "A baby kangaroo is called a joey. It rides in a pouch.",
        "A duck’s webbed feet push water like little paddles.",

        // Space
        "Mars has two moons. Their names are Phobos and Deimos.",
        "Saturn’s rings are made of bits of ice and rock.",
        "The Sun is a star. It looks big because it’s the closest star to us.",
        "Uranus spins on its side as it travels around the Sun.",
        "The Great Red Spot on Jupiter is a giant storm!",
        "The Moon shines because it reflects sunlight.",
        "Mercury is closest to the Sun, but Venus is the hottest planet.",
        "Rusty iron in the ground gives Mars its red color.",
        "Venus takes longer to spin once than to go around the Sun!",
        "A shooting star is a streak of light from a bit of space rock.",
        "Earth spins all the way around about once a day.",
        "The Moon can be up in the sky during the day, too!",

        // Plants and food
        "A tiny acorn can grow into a huge oak tree.",
        "The part of a carrot we usually eat is its root.",
        "A popcorn kernel pops when water inside it turns to steam.",
        "The little trees on a head of broccoli are bunches of flower buds.",
        "Maple syrup starts as watery sap inside a tree.",
        "A pea is a seed. Its pod is like a little green suitcase.",
        "A pumpkin is a fruit. It grows from a flower and has seeds inside.",
        "A pine tree’s needles are its leaves.",
        "A dandelion seed can float away on a tiny, fluffy parachute.",
        "The rings inside a tree trunk can give clues to its age.",
        "An apple cut across the middle has a star of seed pockets inside.",
        "Green leaves use sunlight to help plants make food.",

        // Numbers, patterns and shapes
        "A cube has six square faces. A game die is shaped like a cube.",
        "Two triangles can fit together to make a square.",
        "A dozen means twelve. Half a dozen is six.",
        "A week has seven days. Two weeks have fourteen.",
        "A honeycomb cell has six sides. That shape is a hexagon.",
        "Five pairs of socks make ten socks.",
        "A triangle still has three corners when you turn it upside down.",
        "The minute hand on a clock makes two full trips in two hours.",
        "A square is a special rectangle with all four sides the same length.",
        "You can make ten with one plus nine, two plus eight, or three plus seven.",
        "Five pennies are worth the same as one nickel.",
        "Three rows of three dots make a square of nine dots.",

        // Everyday science
        "An echo is a sound that bounces back to you.",
        "Fog is a cloud that touches the ground.",
        "You see lightning before you hear thunder because light travels faster.",
        "A rainbow can form when sunlight passes through drops of water.",
        "Ice floats because the same amount of water takes up more room as ice.",
        "The tiny drops on a cold glass come from water in the air.",
        "A shadow forms when something blocks the light.",
        "A magnet can pull a steel paper clip through a sheet of paper.",
        "A guitar string makes sound by moving back and forth very fast.",
        "The holes in bread are little pockets left by bubbles of gas.",
        "A soap bubble can show many colors even when the soap is clear.",
        "Wind is moving air. You can see what it does to a waving flag.",

        // Words and sounds
        "Spell the word MOM backward. It still says MOM!",
        "The words sea and see sound the same but mean different things.",
        "Book and worm join up to make bookworm, a person who loves to read.",
        "The letter B sounds just like the name of a buzzing bee.",
        "Take the S off smile and you get mile.",
        "A group of fish swimming together can be called a school.",
        "The word sun has three letters, but the word moon has four.",
        "A baby goat is called a kid!",
        "Change the first letter of cat to H and you get hat.",
        "The word buzz sounds like the noise it names.",
        "Spell the word STOP backward and you get POTS!",
        "The word banana has three beats. You can clap them out. Ba-na-na!",
    }.Select((body, index) => new PipLine(
        index == 0 ? FirstId : $"fun-fact-{index}", "any", "reply", body,
        ["another-fact", "riddle", "quiet"], null, null, "trivia", "surprised")).ToArray();
}

/// <summary>Keep just a shuffled set of indexes per profile, independent of chat history.</summary>
internal sealed class PipFactRotation : IDisposable
{
    private readonly MemoryCache _decks = new(new MemoryCacheOptions { SizeLimit = 4096 });

    public PipLine Next(Guid childId)
    {
        lock (_decks)
        {
            var deck = _decks.GetOrCreate(childId, entry =>
            {
                entry.SetSize(1).SetSlidingExpiration(TimeSpan.FromDays(1));
                return new Deck();
            })!;
            return deck.Next();
        }
    }

    private sealed class Deck
    {
        private readonly int[] _order = Enumerable.Range(0, PipFacts.Lines.Count).ToArray();
        private int _index;
        private int _last;

        public PipLine Next()
        {
            if (_index == 0)
            {
                // Avoid both a repeat at the shuffle boundary and opening with
                // the old octopus line that returning players have already seen.
                Random.Shared.Shuffle(_order);
                if (_order[0] == _last) (_order[0], _order[1]) = (_order[1], _order[0]);
            }
            _last = _order[_index];
            _index = (_index + 1) % _order.Length;
            return PipFacts.Lines[_last];
        }
    }

    public void Dispose() => _decks.Dispose();
}
