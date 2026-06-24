use crate::helpers::shout;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct Props {
    #[serde(default = "default_name")]
    pub name: String,
}

fn default_name() -> String {
    "friend".to_string()
}

pub fn render(props: Props) -> String {
    format!("<h1>Hello {}</h1>", shout(&props.name))
}
