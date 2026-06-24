use crate::helpers::shout;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct Props {
    /// @default "friend"
    pub name: String,
}

pub fn render(props: Props) -> String {
    format!("<h1>Hello {}</h1>", shout(&props.name))
}
