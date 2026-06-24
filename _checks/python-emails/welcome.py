from helpers import shout


def render(name: str = "friend"):
    return f"<h1>Hello {shout(name)}</h1>"
