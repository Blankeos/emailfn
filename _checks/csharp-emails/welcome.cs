public class WelcomeProps {
  /// @example "friend"
  public string Name { get; set; } = null!;
}

public class Welcome {
  public static string Render(WelcomeProps props) {
    return $"<h1>Hello {props.Name.Trim().ToUpper()}</h1>";
  }
}
