use crate::helpers::shout;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct Props {
    /// @example "friend"
    pub name: String,

    /// @example 3
    pub count: i32,

    /// @example true
    pub subscribed: bool,
}

pub fn render(props: Props) -> String {
    let subscribed = if props.subscribed { "yes" } else { "no" };
    format!(
        "<h1>Hello {}</h1><p>Count: {}</p><p>Subscribed: {}</p>",
        shout(&props.name),
        props.count,
        subscribed
    )
}
