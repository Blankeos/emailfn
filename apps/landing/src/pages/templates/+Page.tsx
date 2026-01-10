import { Button } from "@/components/ui/button"
import getTitle from "@/utils/get-title"
import { useMetadata } from "vike-metadata-solid"

export default function Page() {
  useMetadata({
    title: getTitle("Email Templates"),
  })

  return (
    <div class="mx-auto max-w-6xl p-6">
      <div class="mb-4 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="mb-2 font-bold text-3xl">Email Templates</h1>
            <p class="text-muted-foreground">A curated set of common email templates.</p>
          </div>
          <Button
            as="a"
            href="https://github.com/your-org/your-repo#readme-email-templates-contribution"
            variant="secondary"
            target="_blank"
            rel="noopener noreferrer"
          >
            Want to contribute?
          </Button>
        </div>
        <input
          type="text"
          placeholder="Search templates..."
          class="h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Welcome Email */}
        <div class="rounded-lg border bg-card p-4 shadow-sm">
          <img src="/placeholder-welcome.png" alt="Welcome Email" class="mb-3 h-32 w-full rounded-md object-cover" />
          <h3 class="font-semibold">Welcome Email</h3>
          <p class="text-sm text-muted-foreground">Greet new users</p>
        </div>

        {/* OTP */}
        <div class="rounded-lg border bg-card p-4 shadow-sm">
          <img src="/placeholder-otp.png" alt="OTP Email" class="mb-3 h-32 w-full rounded-md object-cover" />
          <h3 class="font-semibold">OTP</h3>
          <p class="text-sm text-muted-foreground">One-time password</p>
        </div>

        {/* Magic Link */}
        <div class="rounded-lg border bg-card p-4 shadow-sm">
          <img src="/placeholder-magic-link.png" alt="Magic Link Email" class="mb-3 h-32 w-full rounded-md object-cover" />
          <h3 class="font-semibold">Magic Link</h3>
          <p class="text-sm text-muted-foreground">Password-less sign-in</p>
        </div>

        {/* Email Verification */}
        <div class="rounded-lg border bg-card p-4 shadow-sm">
          <img src="/placeholder-verify.png" alt="Email Verification" class="mb-3 h-32 w-full rounded-md object-cover" />
          <h3 class="font-semibold">Email Verification</h3>
          <p class="text-sm text-muted-foreground">Confirm email address</p>
        </div>

        {/* Forgot Password */}
        <div class="rounded-lg border bg-card p-4 shadow-sm">
          <img src="/placeholder-reset.png" alt="Forgot Password" class="mb-3 h-32 w-full rounded-md object-cover" />
          <h3 class="font-semibold">Forgot Password</h3>
          <p class="text-sm text-muted-foreground">Secure reset link</p>
        </div>

        {/* Email Footer */}
        <div class="rounded-lg border bg-card p-4 shadow-sm">
          <img src="/placeholder-footer.png" alt="Email Footer" class="mb-3 h-32 w-full rounded-md object-cover" />
          <h3 class="font-semibold">Email Footer</h3>
          <p class="text-sm text-muted-foreground">Reusable footer block</p>
        </div>
      </div>
    </div>
  )
}
