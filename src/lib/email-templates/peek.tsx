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
import { FEEDBACK_REASONS, feedbackUrl } from "@/lib/peek-mail";

interface PeekEmailProps {
  parent: boolean;
  /** The lines with real numbers from the app (peekLines). */
  lines: string[];
  signupUrl: string;
  playUrl: string;
  android: boolean;
  /** Base of the answer page, e.g. https://app.ceritaproject.nl */
  answerBase: string;
  token: string;
}

/**
 * The third mail to the waiting list: a look at what is happening, no pressure, and one short question
 * about what holds people back.
 */
export const PeekEmail = ({
  parent,
  lines,
  signupUrl,
  playUrl,
  android,
  answerBase,
  token,
}: PeekEmailProps) => (
  <Html lang="nl" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>
      {parent
        ? "Er gebeurt inmiddels van alles op CeritaProject. Kijkt u ook even?"
        : "Er gebeurt inmiddels van alles. Kom je ook kijken?"}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ ...text, fontWeight: "bold" }}>CeritaProject</Text>
        <Heading style={h1}>
          {parent ? "Een kijkje bij CeritaProject" : "Er gebeurt van alles 👀"}
        </Heading>
        <Text style={text}>
          {parent
            ? "CeritaProject is nu een paar dagen open en er gebeurt inmiddels van alles. We laten u graag even zien wat:"
            : "CeritaProject is nu een paar dagen open en er gebeurt al van alles. We laten je graag even zien wat:"}
        </Text>
        {lines.map((l) => (
          <Text key={l} style={{ ...text, margin: "0 0 10px" }}>
            {l}
          </Text>
        ))}
        <Text style={{ ...text, margin: "16px 0" }}>
          {parent
            ? "Geen haast en geen verplichting. Als u nieuwsgierig bent, bent u van harte welkom. Ouders hebben een eigen plek, los van de jongeren."
            : "Geen druk en geen moeten. Als je zin hebt, ben je welkom. Gewoon even rondkijken mag ook."}
        </Text>
        <Button className="dm-btn" style={button} href={signupUrl}>
          {parent ? "Even kijken" : "Kom even kijken"}
        </Button>
        {android ? (
          <Text style={{ ...text, margin: "12px 0 0", fontSize: "13px" }}>
            Android? De app staat ook in <Link href={playUrl}>Google Play</Link>.
          </Text>
        ) : null}

        <Text style={{ ...text, margin: "32px 0 8px", fontWeight: "bold" }}>
          {parent ? "Mogen we u één ding vragen?" : "Mogen we je één ding vragen?"}
        </Text>
        <Text style={{ ...text, margin: "0 0 8px" }}>
          {parent
            ? "U heeft nog geen account gemaakt. Wat houdt u tegen? Tik op wat het beste past. Het kost vijf seconden en helpt ons enorm."
            : "Je hebt nog geen account gemaakt. Wat houdt je tegen? Tik op wat het beste past. Het kost vijf seconden en helpt ons echt."}
        </Text>
        {FEEDBACK_REASONS.map((r) => (
          <Text key={r.id} style={{ ...text, margin: "0 0 6px" }}>
            → <Link href={feedbackUrl(answerBase, token, r.id)}>{r.label}</Link>
          </Text>
        ))}

        <Text style={{ ...text, margin: "24px 0" }}>
          {parent
            ? "Hartelijke groet, het team van CeritaProject"
            : "Liefs, het team van CeritaProject 💗"}
        </Text>
        <Text style={footer}>
          {parent
            ? "U krijgt deze mail omdat u zich op de wachtlijst van CeritaProject zette en nog geen account heeft. Daarna mailen we u hier niet meer over."
            : "Je krijgt deze mail omdat je je op de wachtlijst van CeritaProject zette en nog geen account hebt. Daarna mailen we je hier niet meer over."}{" "}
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
