from helpers import shout


# emailfn: name @example "friend"
# emailfn: count @example 3
# emailfn: subscribed @example True
def render(name: str, count: int, subscribed: bool):
    subscribed_label = "yes" if subscribed else "no"
    return f"<h1>Hello {shout(name)}</h1><p>Count: {count}</p><p>Subscribed: {subscribed_label}</p>"
