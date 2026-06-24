require_relative './helpers'

def render(name: "friend")
  "<h1>Hello #{shout(name)}</h1>"
end
