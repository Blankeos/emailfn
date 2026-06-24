import './helpers.dart';

class Props {
  /// @example "friend"
  final String name;

  const Props({
    required this.name,
  });
}

String render(Props props) {
  return '<h1>Hello ${shout(props.name)}</h1>';
}
