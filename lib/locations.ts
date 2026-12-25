export const COUNTRIES = [
  { name: "Argentina", dialCode: "+54" },
  { name: "Australia", dialCode: "+61" },
  { name: "Brazil", dialCode: "+55" },
  { name: "Canada", dialCode: "+1" },
  { name: "China", dialCode: "+86" },
  { name: "Egypt", dialCode: "+20" },
  { name: "France", dialCode: "+33" },
  { name: "Germany", dialCode: "+49" },
  { name: "Ghana", dialCode: "+233" },
  { name: "India", dialCode: "+91" },
  { name: "Italy", dialCode: "+39" },
  { name: "Japan", dialCode: "+81" },
  { name: "Kenya", dialCode: "+254" },
  { name: "Mexico", dialCode: "+52" },
  { name: "Morocco", dialCode: "+212" },
  { name: "Nigeria", dialCode: "+234" },
  { name: "Rwanda", dialCode: "+250" },
  { name: "South Africa", dialCode: "+27" },
  { name: "Spain", dialCode: "+34" },
  { name: "Uganda", dialCode: "+256" },
  { name: "United Kingdom", dialCode: "+44" },
  { name: "United States", dialCode: "+1" },
]

// Countries without an entry here get a free-text state/region field.
export const STATES_BY_COUNTRY: Record<string, string[]> = {
  Nigeria: [
    "Abia", "Abuja (FCT)", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa",
    "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu",
    "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara",
    "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers",
    "Sokoto", "Taraba", "Yobe", "Zamfara",
  ],
}

export function getDialCode(country: string) {
  return COUNTRIES.find((c) => c.name === country)?.dialCode ?? ""
}
