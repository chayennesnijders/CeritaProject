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
import { surveyUrl } from "@/lib/survey";

interface SurveyEmailProps {
  /** Parents and teachers: "u". */
  formal: boolean;
  young: boolean;
  /** Base of the answer page, e.g. https://app.ceritaproject.nl */
  answerBase: string;
  token: string;
}

/** The one-week survey (update-120): a short story, then the stars to tap and three questions. */
export const SurveyEmail = ({ formal, young, answerBase, token }: SurveyEmailProps) => (
  <Html lang="nl" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>
      {formal
        ? "Precies 7 dagen geleden ging CeritaProject open. Hoe bevalt het u?"
        : "Precies 7 dagen geleden gingen we open. Hoe vond jij je eerste week?"}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ ...text, fontWeight: "bold" }}>CeritaProject</Text>
        <Heading style={h1}>{formal ? "Een week CeritaProject" : "Een week geleden… 💗"}</Heading>
        {formal ? (
          <>
            <Text style={text}>
              Precies 7 dagen geleden ging CeritaProject open. Na maanden bouwen, testen en
              twijfelen was het eindelijk zover: een plek waar jongeren hun verhaal kwijt kunnen en
              waar ouders en scholen ze daarbij kunnen helpen.
            </Text>
            <Text style={text}>
              Sindsdien zijn er verhalen gelezen, groepen gevuld en eerste gesprekken gevoerd. En u
              was er vanaf het begin bij. Daar zijn we u echt dankbaar voor.
            </Text>
            <Text style={text}>
              Nu zijn we benieuwd hoe uw eerste week was. We hebben drie korte vragen. Het kost u
              ongeveer één minuut.
            </Text>
          </>
        ) : (
          <>
            <Text style={text}>
              Precies 7 dagen geleden gingen de deuren van CeritaProject open. Na heel lang bouwen
              (en stiekem best wat zenuwen) was het eindelijk zover: een plek waar je jezelf mag
              zijn en waar je verhaal ertoe doet.
            </Text>
            <Text style={text}>
              Sindsdien zijn er verhalen gelezen, groepen gevuld, diertjes geknuffeld en
              complimentjes gegeven. En jij was er vanaf het begin bij. Daar worden we echt blij
              van.
            </Text>
            <Text style={text}>
              Nu zijn we benieuwd: hoe vond jij je eerste week? We hebben drie korte vragen. Het
              kost je één minuutje.
            </Text>
          </>
        )}

        <Text style={{ ...text, margin: "24px 0 8px", fontWeight: "bold" }}>
          {formal ? "Hoeveel sterren geeft u CeritaProject?" : "Hoeveel sterren geef je ons?"}
        </Text>
        {[5, 4, 3, 2, 1].map((s) => (
          <Text key={s} style={{ ...text, margin: "0 0 6px" }}>
            <Link href={surveyUrl(answerBase, token, s)} style={{ textDecoration: "none" }}>
              {"⭐".repeat(s)}
            </Link>
          </Text>
        ))}
        <Text style={{ ...text, margin: "16px 0" }}>
          {formal
            ? "Daarna vragen we nog wat u ervan vindt en wat er beter kan."
            : "Daarna vragen we nog wat je ervan vindt en wat er beter kan."}
        </Text>
        <Button className="dm-btn" style={button} href={surveyUrl(answerBase, token)}>
          Naar de 3 vragen
        </Button>
        <Text style={{ ...text, margin: "16px 0 0", fontSize: "13px" }}>
          {formal
            ? "In ons overzicht staat niet wie wat schreef. Eerlijk mag, ook als het kritisch is."
            : "In ons overzicht staat niet wie wat schreef. Dus wees gerust eerlijk, ook als iets niet fijn was."}
        </Text>

        <Text style={{ ...text, margin: "24px 0" }}>
          {formal
            ? "Hartelijke groet, het team van CeritaProject"
            : "Liefs, het team van CeritaProject 💗"}
        </Text>
        <Text style={footer}>
          {formal
            ? "U krijgt deze mail omdat u een account heeft bij CeritaProject."
            : "Je krijgt deze mail omdat je een account hebt bij CeritaProject."}{" "}
          Vragen? Stuur ons een bericht via ceritaproject.nl/contact-ons (op deze mail kun je niet
          antwoorden).
          {young
            ? " Zit je ergens mee? Kindertelefoon 0800-0432 · 113 (0800-0113) · bij gevaar 112."
            : null}
        </Text>
      </Container>
    </Body>
  </Html>
);
