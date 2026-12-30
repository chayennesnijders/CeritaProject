import { emailStyles, darkModeCss } from "./theme";
const { main, container, h1, text, button, footer } = emailStyles;
import * as React from "react";

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from "@react-email/components";

interface AppStoreEmailProps {
  parent: boolean;
  appStoreUrl: string;
}

/** The App Store mail: short, one big button, the same account as on the waiting list. */
export const AppStoreEmail = ({ parent, appStoreUrl }: AppStoreEmailProps) => (
  <Html lang="nl" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>
      {parent
        ? "Op de iPhone downloadt u CeritaProject nu gewoon uit de App Store."
        : "Geen gedoe meer met je beginscherm: download de app gewoon uit de App Store."}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ ...text, fontWeight: "bold" }}>CeritaProject</Text>
        <Heading style={h1}>
          {parent ? "Nu in de App Store" : "We staan in de App Store! 🎉"}
        </Heading>
        <Text style={text}>
          {parent
            ? "U zette zich op de wachtlijst van CeritaProject. Eerder moest u de app op de iPhone via het beginscherm installeren. Dat hoeft niet meer: CeritaProject staat nu gewoon in de App Store."
            : "Je zette je op de wachtlijst van CeritaProject. Eerst moest je de app op je iPhone via je beginscherm zetten. Dat gedoe is voorbij: we staan nu gewoon in de App Store."}
        </Text>
        <Button className="dm-btn" style={{ ...button, margin: "8px 0 20px" }} href={appStoreUrl}>
          Download in de App Store
        </Button>
        <Text style={text}>
          {parent
            ? "Downloaden is gratis. Open de app, kies dat u ouder of verzorger bent en maak een account. Ouders hebben een eigen plek, los van de jongeren."
            : "Gratis en zonder advertenties. Open de app, maak je account en je bent binnen. Verhalen lezen, je eigen diertje, praten met leeftijdsgenoten of gewoon even je dagboek: het staat er allemaal."}
        </Text>
        <Text style={{ ...text, margin: "24px 0" }}>
          {parent
            ? "Hartelijke groet, het team van CeritaProject"
            : "Liefs, het team van CeritaProject 💗"}
        </Text>
        <Text style={footer}>
          {parent
            ? "U krijgt deze mail omdat u zich op de wachtlijst van CeritaProject zette en nog geen account heeft."
            : "Je krijgt deze mail omdat je je op de wachtlijst van CeritaProject zette en nog geen account hebt."}{" "}
          Vragen? Stuur ons een bericht via ceritaproject.nl/contact-ons (op deze mail kun je niet
          antwoorden).
          {parent
            ? null
            : " Zit je ergens mee? Kindertelefoon 0800-0432 · 113 (0800-0113) · bij gevaar 112."}
        </Text>
      </Container>
    </Body>
  </Html>
);
