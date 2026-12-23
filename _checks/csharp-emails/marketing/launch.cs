namespace Acme.Mail;

public class LaunchProps {
  /// <summary>Who the email is for.</summary>
  /// @example "Ana"
  public string FirstName { get; set; } = null!;
  public string Url { get; set; } = Brand.Home;
  public string? Note { get; set; }
  public decimal Ratio { get; set; } = 1.5m;
  public List<string> Tags { get; set; } = new();
}

public class Launch {
  public static string Render(LaunchProps props) {
    Console.WriteLine("debug output");
    return $"<p>{props.FirstName}|{props.Url}|{props.Note ?? "none"}|{props.Ratio}|{props.Tags.Count}</p>";
  }
}
