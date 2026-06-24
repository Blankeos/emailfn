from helpers import shout


# emailfn: name @example "friend"
def render(name: str):
    return f"<h1>Hello {shout(name)}</h1>"
