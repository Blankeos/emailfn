import { HOME } from "../_partials/brand.js"

/**
 * @typedef {object} LaunchProps
 * @property {string} firstName Who the email is for.
 * @property {string} [url]
 * @property {string | null} [note]
 * @property {number} [ratio=1.5]
 * @property {string[]} [tags]
 * @example { firstName: "Ana" }
 */

/** @param {LaunchProps} props */
export default async function launch(props) {
  const { firstName, url = HOME, note, ratio, tags = [] } = props
  return `<p>${firstName}|${url}|${note ?? "none"}|${ratio}|${tags.length}</p>`
}
