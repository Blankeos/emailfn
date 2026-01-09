---
title: Email Template Standards
categories: ["documentation"]

---

# Shadcn-Like Email Template Standards

This document outlines the design system and standards for our email templates, inspired by shadcn/ui's clean, modern aesthetic.

## Design Philosophy

Our email templates follow these core principles:

- **Clean & Minimal**: Subtle shadows, soft borders, and generous whitespace
- **Professional Yet Approachable**: Modern design that feels trustworthy but not corporate
- **Accessibility First**: High contrast, readable typography, semantic HTML
- **Mobile Responsive**: Optimized for all screen sizes
- **Consistent**: Unified color palette, spacing, and component patterns

## Color Palette

### Primary Colors
- **Slate Gray** (`#0f172a`): Primary text, headings, important elements
- **Light Gray** (`#64748b`): Secondary text, less important content
- **Muted Gray** (`#94a3b8`): tertiary text, captions, legal information

### Accent Colors (Context-Specific)
- **Welcome**: Dark gray (`#0f172a`) - trustworthy, professional
- **Email Verification**: Amber (`#f59e0b`) - attention-grabbing but not alarming
- **Password Reset**: Red (`#ef4444`) - urgency, security alerts
- **Magic Link**: Indigo (`#6366f1`) - modern, magical, tech-forward
- **OTP/Verification**: Green (`#22c55e`) - success, confirmation, security

### Background Colors
- **White** (`#ffffff`): Main content areas
- **Light Gray** (`#f8fafc`): Email background, footer sections
- **Subtle Gray** (`#f1f5f9`): Secondary sections, dividers

## Typography

### Font Stack
```css
font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
```

### Type Scale
- **Headings**: 28px (H1), 18px (H3), 16px (H4) - font-weight: 600-700
- **Body Text**: 16px - font-weight: 400
- **Small Text**: 14px - font-weight: 400-500
- **Captions**: 12px - font-weight: 400

## Spacing System

Based on 4px units for consistency:
- **XS**: 8px
- **SM**: 12px
- **MD**: 16px
- **LG**: 24px
- **XL**: 32px
- **2XL**: 40px
- **3XL**: 48px

## Component Patterns

### Card/Container
```html
<div style="
  background-color: #ffffff;
  border-radius: 12px;
  box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);
  border: 1px solid rgb(226 232 240);
  overflow: hidden;
">
```

### Buttons
Primary buttons use context-specific accent colors:
```html
<a href="#" style="
  display: inline-block;
  background-color: [accent-color];
  color: #ffffff;
  text-decoration: none;
  padding: 12px 28px;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
">
  Button Text
</a>
```

### Alert/Notice Boxes
```html
<div style="
  background-color: [light-bg];
  border: 1px solid [border-color];
  border-radius: 8px;
  padding: 16px;
">
```

## Layout Structure

### Standard Email Layout
1. **Main Container**: 600px max-width, centered
2. **Header Section**: Gradient background, company branding, title
3. **Content Section**: White background, main message
4. **CTA Section**: Centered primary action button
5. **Additional Info**: Instructions, security notices
6. **Footer**: Company info, links, unsubscribe options

### Responsive Design
- Mobile: Adjusted padding, smaller text sizes
- Grid layouts use responsive units
- Buttons remain touch-friendly

## Icon System

We use inline SVG icons for:
- **Security**: Shield, lock, warning triangles
- **Navigation**: Checkmarks, arrows
- **Social**: Twitter, LinkedIn, GitHub logos
- **Status**: Checkmarks, alerts, information

Icons are always 16-24px and use context-appropriate colors.

## Security & Trust Elements

### Visual Security Indicators
- Warning boxes use amber/red colors
- Security notices have distinctive icons
- Expiration times are clearly stated
- QR codes/links are highlighted in special containers

### Trust Building
- Clean, professional design
- Consistent branding
- Clear company information
- Easy unsubscribe preferences

## Template-Specific Guidelines

### Welcome Email
- Dark gray primary color
- Feature highlights with colored indicators
- Multiple call-to-action options
- Getting started checklist

### Email Verification
- Amber accent color
- Prominent verification code display
- Clear expiration information
- Manual entry instructions

### Password Reset
- Red accent color for urgency
- Security-focused messaging
- Password tips and requirements
- Fraud warning notices

### Magic Link Authentication
- Indigo accent color
- "Magic" themed messaging
- Device-specific context
- Security benefits explanation

### OTP Verification
- Green accent color
- Large, readable code display
- Step-by-step instructions
- Security warnings

### Email Footer
- Dark background option available
- Social media integration
- Legal links and unsubscribe
- Company contact information

## Code Standards

### TypeScript
- All templates use TypeScript with strongly typed params
- Default export functions named `render[TemplateName]`
- Optional parameters with sensible defaults

### HTML Structure
- Valid HTML5 markup
- Semantic tags where appropriate
- Inline styles only (no external CSS)
- Responsive design considerations

### Best Practices
- Accessible alt text for images
- Descriptive link text
- High contrast ratios
- Semantic structure for screen readers

## Usage Examples

```tsx
type Params = {
  name: string;
  companyName?: string;
  actionUrl?: string;
}

export default function renderWelcomeEmail({
  name,
  companyName = "Your Company",
  actionUrl = "#"
}: Params) {
  return `<html>...</html>`
}
```

## Browser Compatibility

Tested and optimized for:
- Gmail (web + mobile)
- Outlook (web + desktop)
- Apple Mail
- Yahoo Mail
- Mobile email clients

## Future Considerations

- Dark mode support (can be added via media queries)
- Interactive elements (hover effects via CSS)
- Embedded video support
- Calendar integration for event emails

---

These standards ensure our email templates maintain a consistent, professional appearance while providing excellent user experience across all email clients and devices.
