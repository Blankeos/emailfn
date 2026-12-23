from typing import List, Optional

from _partials.brand import HOME


# emailfn: firstName @example "Ana"
def render(firstName: str, url: str = HOME, note: Optional[str] = None, ratio: float = 1.5, tags: List[str] = []):
    print("debug output")
    return f"<p>{firstName}|{url}|{note or 'none'}|{ratio}|{len(tags)}</p>"
