require_relative './helpers'

# emailfn: name @example "friend"
# emailfn: count @example 3
# emailfn: subscribed @example true
def render(name:, count:, subscribed:)
  subscribed_label = subscribed ? 'yes' : 'no'
  "<h1>Hello #{shout(name)}</h1><p>Count: #{count}</p><p>Subscribed: #{subscribed_label}</p>"
end
