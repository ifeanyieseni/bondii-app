// Gifts are pictures in a private chat. Nothing is delivered, and they can't be turned into
// money, so there is nothing to gain from asking for one. The pages and the server both read this.
export const GIFTS = [
  { id: "coffee", label: "Coffee", sent: "Sent a coffee", priceKobo: 50_000 },
  { id: "flowers", label: "Flowers", sent: "Sent flowers", priceKobo: 100_000 },
  { id: "chocolates", label: "Chocolates", sent: "Sent chocolates", priceKobo: 150_000 },
  { id: "cake", label: "Cake", sent: "Sent a cake", priceKobo: 200_000 },
] as const
export type Gift = (typeof GIFTS)[number]
export type GiftId = Gift["id"]
