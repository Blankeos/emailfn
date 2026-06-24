require_relative './helpers'

# emailfn: name @example "friend"
def render(name:)
  "<h1>Hello #{shout(name)}</h1>"
end
