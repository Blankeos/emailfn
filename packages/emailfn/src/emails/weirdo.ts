/**
 * @default "John"
 */
export type RenderYouHaveAccessEmailProps = {
  /** @default "John" */
  firstName: string
  /** @default false */
  newUser: boolean
}

/**
 * @default "John"
 */
export const controls = {
  firstName: "John",
  newUser: false,
}

export default function (params: RenderYouHaveAccessEmailProps) {
  return `
  <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto; background-color: #f7fafc; border-radius: 8px; border: 1px solid #e2e8f0;">
    <img src="" alt="Logo" style="width: 140px; height: auto; margin-bottom: 20px;" />
    <h1 style="color: #84171f;">Welcome to Appstatic, ${params?.firstName}!</h1>
    <p style="font-size: 16px; color: #4a5568;">
      You are now granted access Appstatic. We're excited to have you on board!
    </p>
    <p style="font-size: 16px; color: #4a5568;">
      Get started exploring our data and let us know if you have any
      questions.
    </p>
    ${params?.newUser ? `<p style="font-size: 16px; color: #4a5568;">It's okay if you haven't signed up yet. Just use this same email and you can easily access our data platform.</p>` : ""}
    <a href="${"localhost:3000"}/account" style="display: inline-block; margin-top: 20px; padding: 10px 20px; font-size: 16px; color: #fff; background-color: #84171f; border-radius: 4px; text-decoration: none;">
      Go to My Account
    </a>
  </div>
`
}
