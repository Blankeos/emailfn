import './helpers.dart';

class Props {
  final String name;

  const Props({
    this.name = 'friend',
  });
}

String render(Props props) {
  return '<h1>Hello ${shout(props.name)}</h1>';
}
