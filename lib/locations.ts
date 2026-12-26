export const COUNTRIES = [
  "Argentina",
  "Australia",
  "Brazil",
  "Canada",
  "China",
  "Egypt",
  "France",
  "Germany",
  "Ghana",
  "India",
  "Italy",
  "Japan",
  "Kenya",
  "Mexico",
  "Morocco",
  "Nigeria",
  "Rwanda",
  "South Africa",
  "Spain",
  "Uganda",
  "United Kingdom",
  "United States",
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
