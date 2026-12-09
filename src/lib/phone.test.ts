import { describe, expect, it } from "vitest";
import { prettyNumber, sha256Hex, toE164 } from "./phone";

describe("phone numbers (must match PhoneNumbers.java and Postgres)", () => {
  it("normalises Indian formats", () => {
    for (const n of ["+91 90000 12345", "9000012345", "09000012345", "919000012345", "0091-90000-12345"]) {
      expect(toE164(n)).toBe("+919000012345");
    }
  });
  it("keeps international numbers and rejects junk", () => {
    expect(toE164("+92 300 1234567")).toBe("+923001234567");
    expect(toE164("001 415 555 0100")).toBe("+14155550100");
    expect(toE164("12345")).toBeNull();
    expect(toE164("unknown")).toBeNull();
  });
  it("hashes exactly like the server and the phone", async () => {
    expect(await sha256Hex("+919000012345")).toBe("0401676a4335b4c1289954c8de8ef2b2ee9ca7fd84e0dda26b67e1e5eeb6e22a");
  });
  it("pretty prints", () => expect(prettyNumber("+919000012345")).toBe("+91 90000 12345"));
});
