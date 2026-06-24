require_relative './helpers'

def render(props)
  "<h1>Hello #{shout(props['name'])}</h1>"
end
