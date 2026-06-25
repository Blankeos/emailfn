public class WelcomeProps {
  /// @example "friend"
  public string Name { get; set; } = null!;

  /// @example 3
  public int Count { get; set; }

  /// @example true
  public bool Subscribed { get; set; }
}

public class Welcome {
  public static string Render(WelcomeProps props) {
    var subscribed = props.Subscribed ? "yes" : "no";
    return $"<h1>Hello {props.Name.Trim().ToUpper()}</h1><p>Count: {props.Count}</p><p>Subscribed: {subscribed}</p>";
  }
}
