import { describe, expect, it } from "vitest";
import { readSavedSession } from "./saved-session";

function encode(session: object): string {
  return `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
}

function cookie(name: string, value: string, domain = "localhost") {
  return { name, value, domain };
}

const SESSION = { access_token: "token-abc", expires_at: 1_900_000_000, refresh_token: "r" };

describe("readSavedSession", () => {
  it("reads the access token and expiry from a single auth cookie", () => {
    const state = { cookies: [cookie("sb-ref-auth-token", encode(SESSION))] };
    expect(readSavedSession(state, "localhost")).toEqual({ accessToken: "token-abc", expiresAt: 1_900_000_000 });
  });

  it("joins a session split across numbered cookies in numeric order", () => {
    const value = encode(SESSION);
    const chunks = [value.slice(0, 5), value.slice(5, 10), value.slice(10)];
    const names = ["sb-ref-auth-token.0", "sb-ref-auth-token.1", "sb-ref-auth-token.2"];
    const state = { cookies: [cookie(names[2], chunks[2]), cookie(names[0], chunks[0]), cookie(names[1], chunks[1])] };
    expect(readSavedSession(state, "localhost")).toEqual({ accessToken: "token-abc", expiresAt: 1_900_000_000 });
  });

  it("sorts ten or more parts numerically", () => {
    const value = encode(SESSION);
    const size = Math.ceil(value.length / 11);
    const cookies = Array.from({ length: 11 }, (_, i) => cookie(`sb-ref-auth-token.${i}`, value.slice(i * size, (i + 1) * size)));
    const state = { cookies: cookies.reverse() };
    expect(readSavedSession(state, "localhost")?.accessToken).toBe("token-abc");
  });

  it("ignores cookies for another host and other cookie names", () => {
    const state = {
      cookies: [cookie("sb-ref-auth-token", encode(SESSION), "preview.example.com"), cookie("theme", "dark")],
    };
    expect(readSavedSession(state, "localhost")).toBeNull();
  });

  it("returns null when the session can't be read", () => {
    expect(readSavedSession({ cookies: [cookie("sb-ref-auth-token", "base64-not json")] }, "localhost")).toBeNull();
    expect(readSavedSession({ cookies: [cookie("sb-ref-auth-token", encode({ expires_at: 1 }))] }, "localhost")).toBeNull();
    expect(readSavedSession({ cookies: [cookie("sb-ref-auth-token", encode({ access_token: "t" }))] }, "localhost")).toBeNull();
    expect(readSavedSession({}, "localhost")).toBeNull();
    expect(readSavedSession(null, "localhost")).toBeNull();
  });
});
