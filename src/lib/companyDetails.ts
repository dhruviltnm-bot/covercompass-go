/**
 * An organisation's details on "My profile" (2026-11-17): tidying and UK format checks, shared by
 * the page and the mock so both say the same thing. Every field is optional. Since 2026-11-18 they
 * also hold a phone, website and logo, which the platform admin can edit too.
 */
import type { CompanyDetails } from "@/api/types";

export const UNITED_KINGDOM = "United Kingdom";

/** Countries a brokerage can be registered in: the UK first, then Europe, the US and Canada A to Z. */
export const COUNTRIES: readonly string[] = [
  UNITED_KINGDOM,
  ...[
    "Albania",
    "Andorra",
    "Austria",
    "Belarus",
    "Belgium",
    "Bosnia and Herzegovina",
    "Bulgaria",
    "Canada",
    "Croatia",
    "Cyprus",
    "Czechia",
    "Denmark",
    "Estonia",
    "Finland",
    "France",
    "Germany",
    "Gibraltar",
    "Greece",
    "Guernsey",
    "Hungary",
    "Iceland",
    "Ireland",
    "Isle of Man",
    "Italy",
    "Jersey",
    "Kosovo",
    "Latvia",
    "Liechtenstein",
    "Lithuania",
    "Luxembourg",
    "Malta",
    "Moldova",
    "Monaco",
    "Montenegro",
    "Netherlands",
    "North Macedonia",
    "Norway",
    "Poland",
    "Portugal",
    "Romania",
    "San Marino",
    "Serbia",
    "Slovakia",
    "Slovenia",
    "Spain",
    "Sweden",
    "Switzerland",
    "Ukraine",
    "United States",
  ],
];

const squash = (v: string) => v.replace(/\s+/g, "").toUpperCase();

/** Companies House number: 8 digits, or 2 letters and 6 digits (e.g. SC123456). */
const COMPANY_NUMBER = /^(\d{8}|[A-Z]{2}\d{6})$/;
/** UK VAT number: GB (or XI for Northern Ireland) is optional, then 9 or 12 digits. */
const VAT_NUMBER = /^(GB|XI)?(\d{9}|\d{12}|GD\d{3}|HA\d{3})$/;
/** A logo must be a small PNG, JPEG or WebP image (the screen resizes it before sending). */
const LOGO_PATTERN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const LOGO_MAX_LENGTH = 400_000;
/** UK postcode, e.g. SW1A 1AA, M1 1AE, B33 8TH. */
const UK_POSTCODE = /^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/;

/** Blank becomes null; numbers lose their spaces; postcodes are upper case with one space. */
export function normaliseCompanyDetails(d: Partial<CompanyDetails>): CompanyDetails {
  const text = (v: string | null | undefined) => v?.trim().replace(/\s+/g, " ") || null;
  const postcode = text(d.postcode);
  const tidyPostcode = postcode
    ? (squash(postcode).match(UK_POSTCODE)?.slice(1, 3).join(" ") ?? postcode.toUpperCase())
    : null;
  let registration = d.registration_number ? squash(d.registration_number) || null : null;
  // Companies House pads short English and Welsh numbers with leading zeros.
  if (registration && /^\d{1,7}$/.test(registration)) registration = registration.padStart(8, "0");
  return {
    registration_number: registration,
    vat_number: d.vat_number ? squash(d.vat_number) || null : null,
    address_line_1: text(d.address_line_1),
    address_line_2: text(d.address_line_2),
    town: text(d.town),
    county: text(d.county),
    postcode: tidyPostcode,
    country: text(d.country),
    // Contact details and logo (2026-11-18, from the live Cover Compass): kept as given.
    phone: text(d.phone),
    website: text(d.website),
    logo: d.logo?.trim() || null,
  };
}

export type CompanyDetailsErrors = Partial<Record<keyof CompanyDetails, string>>;

/** Problems with each field, after tidying. An address, once started, needs line 1, town and postcode. */
export function companyDetailsErrors(raw: Partial<CompanyDetails>): CompanyDetailsErrors {
  const d = normaliseCompanyDetails(raw);
  const errors: CompanyDetailsErrors = {};
  if (d.registration_number && !COMPANY_NUMBER.test(d.registration_number))
    errors.registration_number =
      "Enter the 8-character Companies House number, e.g. 01234567 or SC123456.";
  if (d.vat_number && !VAT_NUMBER.test(d.vat_number))
    errors.vat_number = "Enter a UK VAT number, e.g. GB123456789.";
  const started = d.address_line_1 || d.address_line_2 || d.town || d.county || d.postcode;
  if (started) {
    if (!d.address_line_1) errors.address_line_1 = "Enter the first line of the address.";
    if (!d.town) errors.town = "Enter the town or city.";
    if (!d.postcode) errors.postcode = "Enter the postcode.";
  }
  const inUk = !d.country || d.country.toLowerCase() === UNITED_KINGDOM.toLowerCase();
  if (d.postcode && inUk && !UK_POSTCODE.test(squash(d.postcode)))
    errors.postcode = "Enter a UK postcode, e.g. SW1A 1AA.";
  if (d.logo && !LOGO_PATTERN.test(d.logo)) errors.logo = "The logo must be a PNG, JPEG or WebP image.";
  else if (d.logo && d.logo.length > LOGO_MAX_LENGTH) errors.logo = "The logo is too large. Try a smaller image.";
  return errors;
}

/** The first problem, for an API error message; null when the details are fine. */
export function companyDetailsProblem(d: Partial<CompanyDetails>): string | null {
  return Object.values(companyDetailsErrors(d))[0] ?? null;
}
