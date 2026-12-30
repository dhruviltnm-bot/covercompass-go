/**
 * Dropdown choices for people's and organisations' details (2026-11-18, project owner: "add
 * dropdowns where possible"). Job title and department have an "Other" choice that lets the person
 * type their own, so nothing anyone already saved is lost. Lists follow the live Cover Compass
 * profile (its Areas of Specialisation list is included in `SPECIALISMS`).
 */
import type { FirmType } from "@/lib/access";

/** The choice that reveals a text box for a value not in the list. */
export const OTHER = "__other__";

const BROKER_JOB_TITLES = [
  "Account Executive",
  "Account Handler",
  "Account Manager",
  "Associate Director",
  "Broker",
  "Business Development Manager",
  "Claims Handler",
  "Commercial Broker",
  "Compliance Officer",
  "Director",
  "Head of Commercial",
  "Managing Director",
  "Operations Manager",
  "Placement Broker",
  "Senior Account Handler",
  "Senior Broker",
  "Trainee Broker",
];

const UNDERWRITER_JOB_TITLES = [
  "Assistant Underwriter",
  "Chief Underwriting Officer",
  "Claims Handler",
  "Director",
  "Head of Underwriting",
  "Operations Manager",
  "Portfolio Manager",
  "Pricing Analyst",
  "Risk Surveyor",
  "Senior Underwriter",
  "Trainee Underwriter",
  "Underwriter",
  "Underwriting Assistant",
  "Underwriting Manager",
];

const BROKER_DEPARTMENTS = [
  "Account Management",
  "Agriculture & Rural",
  "Claims",
  "Commercial Lines",
  "Compliance",
  "Corporate",
  "Management",
  "Motor & Fleet",
  "New Business",
  "Operations",
  "Personal Lines",
  "Specialty & Professional Risks",
];

const UNDERWRITER_DEPARTMENTS = [
  "Agriculture",
  "Casualty & Liability",
  "Claims",
  "Commercial Lines",
  "Cyber & Technology",
  "Management",
  "Motor & Fleet",
  "Operations",
  "Pricing & Actuarial",
  "Property",
  "Specialty",
];

export function jobTitlesFor(firmType: FirmType = "broker"): string[] {
  return firmType === "underwriter" ? UNDERWRITER_JOB_TITLES : BROKER_JOB_TITLES;
}

export function departmentsFor(firmType: FirmType = "broker"): string[] {
  return firmType === "underwriter" ? UNDERWRITER_DEPARTMENTS : BROKER_DEPARTMENTS;
}

/** Areas of specialisation: the live Cover Compass list plus the classes this demo works with. */
export const SPECIALISMS = [
  "Agriculture",
  "Commercial combined",
  "Commercial property",
  "Construction",
  "Cyber",
  "Directors & officers",
  "Employers' liability",
  "Fleet",
  "Haulage",
  "Marine & cargo",
  "Motor trade",
  "Personal lines",
  "Professional indemnity",
  "Property owners",
  "Public liability",
  "Rural estates",
  "Tradesmen",
];

/** Countries, the UK and nearby jurisdictions first. */
export const COUNTRIES = [
  "United Kingdom",
  "Ireland",
  "Isle of Man",
  "Jersey",
  "Guernsey",
  "Gibraltar",
  ...[
    "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda", "Argentina",
    "Armenia", "Australia", "Austria", "Azerbaijan", "Bahamas", "Bahrain", "Bangladesh", "Barbados",
    "Belarus", "Belgium", "Belize", "Benin", "Bermuda", "Bhutan", "Bolivia", "Bosnia and Herzegovina",
    "Botswana", "Brazil", "Brunei", "Bulgaria", "Burkina Faso", "Burundi", "Cambodia", "Cameroon",
    "Canada", "Cape Verde", "Cayman Islands", "Central African Republic", "Chad", "Chile", "China",
    "Colombia", "Comoros", "Congo", "Costa Rica", "Croatia", "Cuba", "Cyprus", "Czech Republic",
    "Democratic Republic of the Congo", "Denmark", "Djibouti", "Dominica", "Dominican Republic",
    "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini",
    "Ethiopia", "Fiji", "Finland", "France", "Gabon", "Gambia", "Georgia", "Germany", "Ghana",
    "Greece", "Grenada", "Guatemala", "Guinea", "Guinea-Bissau", "Guyana", "Haiti", "Honduras",
    "Hong Kong", "Hungary", "Iceland", "India", "Indonesia", "Iran", "Iraq", "Israel", "Italy",
    "Ivory Coast", "Jamaica", "Japan", "Jordan", "Kazakhstan", "Kenya", "Kiribati", "Kosovo",
    "Kuwait", "Kyrgyzstan", "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia", "Libya",
    "Liechtenstein", "Lithuania", "Luxembourg", "Madagascar", "Malawi", "Malaysia", "Maldives",
    "Mali", "Malta", "Marshall Islands", "Mauritania", "Mauritius", "Mexico", "Micronesia",
    "Moldova", "Monaco", "Mongolia", "Montenegro", "Morocco", "Mozambique", "Myanmar", "Namibia",
    "Nauru", "Nepal", "Netherlands", "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Korea",
    "North Macedonia", "Norway", "Oman", "Pakistan", "Palau", "Palestine", "Panama",
    "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Poland", "Portugal", "Qatar", "Romania",
    "Russia", "Rwanda", "Saint Kitts and Nevis", "Saint Lucia", "Saint Vincent and the Grenadines",
    "Samoa", "San Marino", "Sao Tome and Principe", "Saudi Arabia", "Senegal", "Serbia",
    "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia", "Solomon Islands", "Somalia",
    "South Africa", "South Korea", "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname",
    "Sweden", "Switzerland", "Syria", "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Timor-Leste",
    "Togo", "Tonga", "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan", "Tuvalu", "Uganda",
    "Ukraine", "United Arab Emirates", "United States", "Uruguay", "Uzbekistan", "Vanuatu",
    "Vatican City", "Venezuela", "Vietnam", "Yemen", "Zambia", "Zimbabwe",
  ],
];
