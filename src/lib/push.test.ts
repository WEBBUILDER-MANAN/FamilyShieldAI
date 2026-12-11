import { describe, expect, it } from "vitest";
import { normalizeNotificationPermission } from "./push";

describe("normalizeNotificationPermission", () => {
  it("maps granted and denied permission values", () => {
    expect(normalizeNotificationPermission("granted")).toBe("granted");
    expect(normalizeNotificationPermission("denied")).toBe("denied");
  });

  it("maps the browser default state to prompt", () => {
    expect(normalizeNotificationPermission("default")).toBe("prompt");
  });
});
