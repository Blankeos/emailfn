require_relative './helpers'

def render(props)
  "<h1>Hello #{shout(props['name'] || 'friend')}</h1>"
end
