from helpers import shout


def render(props):
    return f"<h1>Hello {shout(props.get('name', 'friend'))}</h1>"
