import './helpers.dart';

String render(Map<String, dynamic> props) {
  final name = props['name'] as String? ?? 'friend';
  return '<h1>Hello ${shout(name)}</h1>';
}
