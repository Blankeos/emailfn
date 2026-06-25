class Welcome {
  static class Props {
    /** @example "friend" */
    public String name;

    /** @example 3 */
    public int count;

    /** @example true */
    public boolean subscribed;
  }

  static String render(Props props) {
    String subscribed = props.subscribed ? "yes" : "no";
    return "<h1>Hello " + props.name.trim().toUpperCase() + "</h1><p>Count: " + props.count + "</p><p>Subscribed: " + subscribed + "</p>";
  }
}
