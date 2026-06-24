import './helpers.dart';

String render(Map<String, dynamic> props) {
  return '<h1>Hello ${shout(props['name'] as String)}</h1>';
}
