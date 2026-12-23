import '../_partials/brand.dart';

class Props {
  /// Who the email is for.
  /// @example "Ana"
  final String firstName;
  final String url;
  final String? note;
  final double ratio;
  final List<String> tags;

  const Props({
    required this.firstName,
    this.url = home,
    this.note,
    this.ratio = 1.5,
    this.tags = const [],
  });
}

Future<String> render(Props props) async {
  print('debug output');
  return '<p>${props.firstName}|${props.url}|${props.note ?? 'none'}|${props.ratio}|${props.tags.length}</p>';
}
