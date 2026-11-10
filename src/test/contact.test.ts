import { describe, expect, it } from "vitest";
import {
  PHARMACY_EMAIL,
  PHARMACY_EMAIL_HREF,
  PHARMACY_PHONE,
  PHARMACY_PHONE_DISPLAY,
  PHARMACY_PHONE_HREF,
} from "@/lib/contact";

describe("pharmacy contact details", () => {
  it("shows the email the owner gave", () => expect(PHARMACY_EMAIL).toBe("popimylona@yahoo.gr"));
  it("shows the phone number the owner gave", () => expect(PHARMACY_PHONE).toBe("2285026899"));
  it("taps to call the Greek number", () => expect(PHARMACY_PHONE_HREF).toBe("tel:+302285026899"));
  it("opens the mail app for the pharmacy address", () => expect(PHARMACY_EMAIL_HREF).toBe("mailto:popimylona@yahoo.gr"));
  it("prints the number in a readable form", () => expect(PHARMACY_PHONE_DISPLAY).toBe("22850 26899"));
});
