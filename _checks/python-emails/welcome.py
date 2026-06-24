from helpers import shout


def render(props):
    return f"<h1>Hello {shout(props['name'])}</h1>"
