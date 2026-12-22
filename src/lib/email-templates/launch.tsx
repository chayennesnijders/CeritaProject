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
  Link,
  Preview,
  Text,
} from "@react-email/components";

interface LaunchEmailProps {
  parent: boolean;
  android: boolean;
  iphone: boolean;
  /** Is the iPhone app public in the App Store yet? Otherwise iPhones get the home-screen steps. */
  appStore: boolean;
  playUrl: string;
  appStoreUrl: string;
  appUrl: string;
  signupUrl: string;
  /** The reminder a few days later, for addresses that made no account yet. */
  reminder?: boolean;
}

/** The one mail to the waiting list when the app opens: how to get it on your phone and make an account. */
export const LaunchEmail = ({
  parent,
  android,
  iphone,
  appStore,
  playUrl,
  appStoreUrl,
  appUrl,
  signupUrl,
  reminder = false,
}: LaunchEmailProps) => (
  <Html lang="nl" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>
      {reminder
        ? parent
          ? "Uw plek bij CeritaProject staat nog klaar"
          : "Je hebt nog geen account. Je plek staat klaar!"
        : parent
          ? "CeritaProject is er, met een eigen plek voor ouders"
          : "Het is zover: de app is er!"}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ ...text, fontWeight: "bold" }}>CeritaProject</Text>
        <Heading style={h1}>
          {reminder
            ? parent
              ? "Uw plek staat nog klaar"
              : "Je plek staat nog klaar 💗"
            : parent
              ? "CeritaProject is er"
              : "De app is er! 💗"}
        </Heading>
        {reminder ? (
          <Text style={text}>
            {parent
              ? "Een paar dagen geleden kreeg u een mail dat CeritaProject er is. Met dit e-mailadres is nog geen account gemaakt. Wilt u toch nog meedoen? Het duurt maar een minuut."
              : "Een paar dagen geleden kreeg je een mail dat de app er is. Met dit e-mailadres is nog geen account gemaakt. Je plek staat nog voor je klaar en het duurt maar een minuut!"}
          </Text>
        ) : parent ? (
          <Text style={text}>
            U stond op de wachtlijst van CeritaProject. De app is er nu, met ook een eigen plek voor
            ouders en verzorgers: elke dag een tip, handleidingen voor lastige gesprekken en een
            eigen dagboek. U ziet niets van de jongeren, ook niet van uw eigen kind. Zo blijft het
            hun veilige plek.
          </Text>
        ) : (
          <Text style={text}>
            Je stond op de wachtlijst van CeritaProject en het is zover: de app is er! Een veilige
            plek om verhalen te lezen, je eigen verhaal te delen en te praten met leeftijdsgenoten
            die het snappen.
          </Text>
        )}
        {android ? (
          <>
            <Text style={text}>
              <b>🤖 Android:</b> download de app gratis in Google Play.
            </Text>
            <Button className="dm-btn" style={{ ...button, margin: "0 0 20px" }} href={playUrl}>
              ▶ Download in Google Play
            </Button>
          </>
        ) : null}
        {iphone && appStore ? (
          <>
            <Text style={text}>
              <b>🍎 iPhone:</b> download de app gratis in de App Store.
            </Text>
            <Button className="dm-btn" style={{ ...button, margin: "0 0 20px" }} href={appStoreUrl}>
              🍎 Download in de App Store
            </Button>
          </>
        ) : null}
        {iphone && !appStore ? (
          <Text style={text}>
            <b>🍎 iPhone:</b> de app komt binnenkort in de App Store. Tot die tijd zet je hem zo op
            je beginscherm:
            <br />
            1. Open <Link href={appUrl}>{appUrl.replace(/^https?:\/\//, "")}</Link> in Safari.
            <br />
            2. Tik onderaan op de Deel-knop (het vierkantje met de pijl omhoog).
            <br />
            3. Tik op ‘Zet op beginscherm’ en dan op ‘Voeg toe’.
            <br />
            Staat de app straks in de App Store? Dan zie je dat in de app en houd je hetzelfde
            account.
          </Text>
        ) : null}
        <Button className="dm-btn" style={button} href={signupUrl}>
          {parent ? "Maak een ouder-account" : "Maak mijn account"}
        </Button>
        {parent ? null : (
          <Text style={{ ...text, margin: "24px 0 0" }}>
            Maak je account met dit e-mailadres. Was je een van de eerste 500? Dan staat Riti voor
            je klaar als je eigen diertje. 🐻
          </Text>
        )}
        <Text style={{ ...text, margin: "24px 0" }}>
          {parent
            ? "Met vriendelijke groet, het team van CeritaProject"
            : "Je bent niet de enige. Fijn dat je er bent!"}
        </Text>
        <Text style={footer}>
          {reminder
            ? "Dit is de enige herinnering. Je krijgt hem omdat je je op de wachtlijst van CeritaProject zette."
            : "Je krijgt deze ene mail omdat je je op de wachtlijst van CeritaProject zette."}{" "}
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
