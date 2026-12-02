import { describe, expect, it } from "vitest";
import { isPersonaEmail, personaEmail } from "./persona-email";

describe("personaEmail", () => {
  it("appends the persona to the base address's plus tag", () => {
    expect(personaEmail("sam+e2e@example.com", "default")).toBe("sam+e2e-default@example.com");
    expect(personaEmail("sam+lay-e2e@example.com", "default")).toBe("sam+lay-e2e-default@example.com");
  });

  it("refuses a base address whose plus tag doesn't end in e2e", () => {
    expect(() => personaEmail("sam@example.com", "default")).toThrow(/E2E_EMAIL/);
    expect(() => personaEmail("sam+work@example.com", "default")).toThrow(/E2E_EMAIL/);
    expect(() => personaEmail("sam+e2e-x@example.com", "default")).toThrow(/E2E_EMAIL/);
    expect(() => personaEmail("sam+notae2e@example.com", "default")).toThrow(/E2E_EMAIL/);
    expect(() => personaEmail("", "default")).toThrow(/E2E_EMAIL/);
  });
});

describe("isPersonaEmail", () => {
  it("accepts an address whose plus tag ends in e2e-<persona>", () => {
    expect(isPersonaEmail("sam+e2e-default@example.com", "default")).toBe(true);
    expect(isPersonaEmail("sam+lay-e2e-default@example.com", "default")).toBe(true);
    expect(isPersonaEmail("Sam+Lay-E2E-Default@Example.com", "default")).toBe(true);
  });

  it("rejects an address with no plus tag or another tag", () => {
    expect(isPersonaEmail("sam@example.com", "default")).toBe(false);
    expect(isPersonaEmail("sam+e2e@example.com", "default")).toBe(false);
    expect(isPersonaEmail("sam+work@example.com", "default")).toBe(false);
    expect(isPersonaEmail("sam+e2e-other@example.com", "default")).toBe(false);
    expect(isPersonaEmail("sam+e2e-default-x@example.com", "default")).toBe(false);
    expect(isPersonaEmail("sam+note2e-default@example.com", "default")).toBe(false);
    expect(isPersonaEmail("e2e-default@example.com", "default")).toBe(false);
    expect(isPersonaEmail("", "default")).toBe(false);
  });

  it("accepts every address personaEmail derives", () => {
    expect(isPersonaEmail(personaEmail("sam+lay-e2e@example.com", "busy"), "busy")).toBe(true);
  });
});
