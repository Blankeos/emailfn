require_relative '../_partials/brand'

# emailfn: firstName @example "Ana"
def render(firstName:, url: HOME_URL, note: nil, ratio: 1.5, tags: [])
  puts 'debug output'
  "<p>#{firstName}|#{url}|#{note || 'none'}|#{ratio}|#{tags.length}</p>"
end
