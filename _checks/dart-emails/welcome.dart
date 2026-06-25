import './helpers.dart';

class Props {
  /// @example "friend"
  final String name;

  /// @example 3
  final int count;

  /// @example true
  final bool subscribed;

  const Props({
    required this.name,
    required this.count,
    required this.subscribed,
  });
}

String render(Props props) {
  final subscribed = props.subscribed ? 'yes' : 'no';
  return '<h1>Hello ${shout(props.name)}</h1><p>Count: ${props.count}</p><p>Subscribed: $subscribed</p>';
}
