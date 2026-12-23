package marketing;

import java.util.List;

public class Launch {
  static class Props {
    /** Who the email is for. @example "Ana" */
    public String firstName;
    public String url = Brand.HOME;
    public String note = null;
    public float ratio = 1.5f;
    public List<String> tags = List.of();
  }

  static String render(Props props) {
    System.out.println("debug output");
    String note = props.note == null ? "none" : props.note;
    return "<p>" + props.firstName + "|" + props.url + "|" + note + "|" + props.ratio + "|" + props.tags.size() + "</p>";
  }
}
