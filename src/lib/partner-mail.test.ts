import { describe, expect, it } from "vitest";
import * as React from "react";
import { render } from "@react-email/components";
import { PartnerWelcomeEmail } from "./email-templates/partner-welcome";
import { loginFor } from "./site";

describe("partner welcome mail", () => {
  it("carries the code and a login link with the klantenzoeker option", async () => {
    const url = loginFor("klantenzoeker", "KZ7P-2M9Q");
    expect(url).toBe("https://app.ceritaproject.nl/auth?rol=klantenzoeker&code=KZ7P-2M9Q");
    const html = await render(
      React.createElement(PartnerWelcomeEmail, {
        name: "Sanne",
        code: "KZ7P-2M9Q",
        loginUrl: url,
        infoUrl: "https://ceritaproject.nl/klantenzoeker",
        groupUrl: "https://chat.whatsapp.com/AbC123",
      }),
    );
    expect(html).toContain("KZ7P-2M9Q");
    expect(html).toContain("https://chat.whatsapp.com/AbC123");
    expect(html).toContain("CeritaStudio");
    expect(html).toContain("rol=klantenzoeker&amp;code=KZ7P-2M9Q");
    expect(html).toMatch(/Welkom als klantenzoeker, (<!-- -->)?Sanne/);
  });
});
