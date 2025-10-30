import { useMetadata } from "vike-metadata-solid"
import getTitle from "@/utils/get-title"

export default function Page() {
  useMetadata({
    title: getTitle("Email Templates"),
  })

  return (
    <div class="mx-auto max-w-4xl p-6">
      <h1 class="mb-6 font-bold text-3xl">Email Template Library</h1>

      <p class="mb-6 text-lg">
        A growing collection of copy-pasteable email templates for common use cases. Each template
        includes TypeScript types and example usage.
      </p>

      <div class="space-y-8">
        {/* Welcome Email */}
        <div class="rounded-lg border p-6">
          <h2 class="mb-4 font-semibold text-2xl">Welcome Email</h2>
          <p class="mb-4">A friendly welcome email for new users.</p>

          <h3 class="mb-2 font-medium text-lg">Template Code</h3>
          <pre class="mb-4 overflow-x-auto rounded bg-gray-100 p-4 text-sm">
            <code>{`// emails/welcome.ts
export interface WelcomeSchema {
  name: string;
  companyName: string;
}

export default function welcome({ name, companyName }: WelcomeSchema): string {
  return \`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Welcome to \${companyName}</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #4F46E5;">Welcome to \${companyName}, \${name}!</h1>
          <p>Thank you for joining us. We're excited to have you on board.</p>
          <p>Here's what you can do next:</p>
          <ul>
            <li>Complete your profile</li>
            <li>Explore our features</li>
            <li>Connect with the community</li>
          </ul>
          <p>If you have any questions, feel free to reach out.</p>
          <p>Best regards,<br>The \${companyName} Team</p>
        </div>
      </body>
    </html>
  \`;
}

export const schema: WelcomeSchema = {
  name: "John Doe",
  companyName: "My Company"
};`}</code>
          </pre>
        </div>

        {/* OTP Email */}
        <div class="rounded-lg border p-6">
          <h2 class="mb-4 font-semibold text-2xl">OTP Verification</h2>
          <p class="mb-4">One-time password verification email.</p>

          <h3 class="mb-2 font-medium text-lg">Template Code</h3>
          <pre class="mb-4 overflow-x-auto rounded bg-gray-100 p-4 text-sm">
            <code>{`// emails/otp.ts
export interface OTPSchema {
  email: string;
  code: string;
  expiresIn: number;
}

export default function otp({ email, code, expiresIn }: OTPSchema): string {
  return \`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Your Verification Code</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #DC2626;">Your Verification Code</h1>
          <p>Hello,</p>
          <p>Your verification code is:</p>
          <div style="background: #F3F4F6; padding: 20px; text-align: center; margin: 20px 0;">
            <span style="font-size: 32px; font-weight: bold; letter-spacing: 4px;">\${code}</span>
          </div>
          <p>This code will expire in <strong>\${expiresIn} minutes</strong>.</p>
          <p>If you didn't request this code, please ignore this email.</p>
          <p>Sent to: \${email}</p>
        </div>
      </body>
    </html>
  \`;
}

export const schema: OTPSchema = {
  email: "user@example.com",
  code: "123456",
  expiresIn: 10
};`}</code>
          </pre>
        </div>

        {/* Footer Component */}
        <div class="rounded-lg border p-6">
          <h2 class="mb-4 font-semibold text-2xl">Email Footer</h2>
          <p class="mb-4">A reusable footer component for your emails.</p>

          <h3 class="mb-2 font-medium text-lg">Template Code</h3>
          <pre class="mb-4 overflow-x-auto rounded bg-gray-100 p-4 text-sm">
            <code>{`// emails/footer.ts
export interface FooterSchema {
  companyName: string;
  year: number;
  unsubscribeUrl?: string;
}

export default function footer({ companyName, year, unsubscribeUrl }: FooterSchema): string {
  return \`
    <div style="border-top: 1px solid #E5E7EB; margin-top: 40px; padding-top: 20px; color: #6B7280; font-size: 14px;">
      <p>&copy; \${year} \${companyName}. All rights reserved.</p>
      <p>
        This email was sent to you because you subscribed to our service.
        \${unsubscribeUrl ? \`<a href="\${unsubscribeUrl}" style="color: #4F46E5;">Unsubscribe</a>\` : ''}
      </p>
      <p>
        <a href="#" style="color: #4F46E5; margin-right: 10px;">Privacy Policy</a>
        <a href="#" style="color: #4F46E5; margin-right: 10px;">Terms of Service</a>
        <a href="#" style="color: #4F46E5;">Contact Us</a>
      </p>
    </div>
  \`;
}

export const schema: FooterSchema = {
  companyName: "My Company",
  year: new Date().getFullYear(),
  unsubscribeUrl: "https://example.com/unsubscribe"
};`}</code>
          </pre>
        </div>

        {/* Password Reset */}
        <div class="rounded-lg border p-6">
          <h2 class="mb-4 font-semibold text-2xl">Password Reset</h2>
          <p class="mb-4">Password reset notification with secure link.</p>

          <h3 class="mb-2 font-medium text-lg">Template Code</h3>
          <pre class="mb-4 overflow-x-auto rounded bg-gray-100 p-4 text-sm">
            <code>{`// emails/password-reset.ts
export interface PasswordResetSchema {
  name: string;
  resetUrl: string;
  expiresIn: number;
}

export default function passwordReset({ name, resetUrl, expiresIn }: PasswordResetSchema): string {
  return \`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Reset Your Password</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #DC2626;">Reset Your Password</h1>
          <p>Hello \${name},</p>
          <p>You requested to reset your password. Click the button below to create a new password:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="\${resetUrl}" style="background: #DC2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
              Reset Password
            </a>
          </div>
          <p>This link will expire in <strong>\${expiresIn} minutes</strong> for security reasons.</p>
          <p>If you didn't request this reset, please ignore this email.</p>
          <p>Best regards,<br>The Team</p>
        </div>
      </body>
    </html>
  \`;
}

export const schema: PasswordResetSchema = {
  name: "John Doe",
  resetUrl: "https://example.com/reset?token=abc123",
  expiresIn: 60
};`}</code>
          </pre>
        </div>
      </div>

      <div class="mt-8 rounded bg-green-50 p-4">
        <p class="text-green-800">
          <strong>Contribute:</strong> Have a useful template? Submit a PR to add it to this
          library!
        </p>
      </div>
    </div>
  )
}
