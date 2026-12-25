using System.Text.Json;

namespace PipQuiz.Api.Play;

internal sealed record PlayItem(string Id, string Renderer, string Prompt, string Hint, JsonElement Config);
internal sealed record PlayLevel(string ActivityId, string AgeBand, int Level, string Title, PlayItem[] Items);

internal sealed class PlayCatalog
{
    private readonly Dictionary<(string, string, int), PlayLevel> levels = new();
    private readonly HashSet<string> unlisted = [];
    private readonly Dictionary<string, JsonElement> answers = new();

    public PlayCatalog(string directory)
    {
        foreach (var file in Directory.EnumerateFiles(directory, "*.json", SearchOption.AllDirectories))
        {
            using var document = JsonDocument.Parse(File.ReadAllText(file));
            var root = document.RootElement;
            var level = root.Deserialize<PlayLevel>(JsonSerializerOptions.Web)
                ?? throw new InvalidDataException($"Empty play content in {file}");
            if (level.Items.Length == 0 || !levels.TryAdd((level.ActivityId, level.AgeBand, level.Level), level))
                throw new InvalidDataException($"Empty or duplicate level in {file}");

            // Keep contract fixtures addressable for old checkpoints, out of the daily plan.
            if (Path.GetRelativePath(directory, file).StartsWith('_')) unlisted.Add(level.ActivityId);
            foreach (var item in root.GetProperty("items").EnumerateArray())
            {
                var id = item.GetProperty("id").GetString();
                if (string.IsNullOrWhiteSpace(id) || !item.TryGetProperty("answer", out var key)
                    || key.ValueKind != JsonValueKind.Object || !key.EnumerateObject().Any()
                    || !answers.TryAdd(id, key.Clone()))
                    throw new InvalidDataException($"Missing answer or duplicate item in {file}");
            }
        }
    }

    private static string ContentBand(string band) => band == "seedling" ? "sprout" : band;
    public PlayLevel? Find(string activity, string band, int level) => levels.GetValueOrDefault((activity, ContentBand(band), level));
    public IEnumerable<PlayLevel> Levels(string activity, string band) =>
        levels.Values.Where(l => l.ActivityId == activity && l.AgeBand == ContentBand(band)).OrderBy(l => l.Level);
    public IReadOnlyDictionary<string, string> ActivityTitles(string band) =>
        levels.Values.Where(l => l.AgeBand == ContentBand(band) && !unlisted.Contains(l.ActivityId)).OrderBy(l => l.Level)
            .DistinctBy(l => l.ActivityId).ToDictionary(l => l.ActivityId, l => l.Title);

    public JsonElement Answer(string itemId) => answers[itemId];
}
