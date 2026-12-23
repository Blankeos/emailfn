use crate::brand;
use serde::Deserialize;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Props {
    /// Who the email is for.
    /// @example "Ana"
    pub first_name: String,
    #[serde(default = "brand::home")]
    pub url: String,
    pub note: Option<String>,
    /// @default 1.5
    pub ratio: f32,
    #[serde(default)]
    pub tags: Vec<String>,
}

pub fn render(props: Props) -> String {
    println!("debug output");
    let note = props.note.unwrap_or("none".to_string());
    format!("<p>{}|{}|{}|{}|{}</p>", props.first_name, props.url, note, props.ratio, props.tags.len())
}
