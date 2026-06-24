class Welcome {
  static class Props {
    /** @example "friend" */
    public String name;
  }

  static String render(Props props) {
    return "<h1>Hello " + props.name.trim().toUpperCase() + "</h1>";
  }
}
