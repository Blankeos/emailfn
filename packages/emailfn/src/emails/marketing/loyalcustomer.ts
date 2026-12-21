import footer from "../_footer"

export default function renderLoyalCustomerEmail() {
  return `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 40px auto; text-align: center; color: #718096; font-size: 14px;">
      <p>Thank you for being a loyal customer! We appreciate your continued support.</p>
      ${footer()}
      </div>`
}
