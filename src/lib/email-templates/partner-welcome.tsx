import { emailStyles, darkModeCss } from './theme'
const { main, container, h1, text, button, footer, codeStyle } = emailStyles
import * as React from 'react'

import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'

interface PartnerWelcomeEmailProps {
  name: string
  code: string
  loginUrl: string
  infoUrl: string
  groupUrl?: string | null
}

/** Sent when an admin approves someone as klantenzoeker: what happens next, their code and the login link. */
export const PartnerWelcomeEmail = ({ name, code, loginUrl, infoUrl, groupUrl }: PartnerWelcomeEmailProps) => (
  <Html lang="nl" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>Welkom als klantenzoeker bij CeritaProject</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ ...text, fontWeight: 'bold' }}>CeritaProject</Text>
        <Heading style={h1}>Welkom als klantenzoeker, {name}!</Heading>
        <Text style={text}>
          Wat leuk dat je erbij komt! Je aanmelding is goedgekeurd. Vanaf nu kun je scholen en organisaties
          doorgeven voor de lespakketten van CeritaProject en daarmee commissie verdienen. In je portaal vind je
          je eigen code, je intakelink en al het verkoopmateriaal.
        </Text>
        <Text style={text}>
          <b>Zo begin je:</b>
          <br />
          1. Tik op de knop hieronder en maak je account. De optie ‘klantenzoeker’ staat al aan.
          <br />
          2. Bevestig je e-mailadres met de link die je daarna krijgt.
          <br />
          3. Vul je code in als hij er nog niet staat. Dan zie je je portaal.
        </Text>
        <Text style={codeStyle}>{code}</Text>
        <Button className="dm-btn" style={button} href={loginUrl}>
          Maak mijn account
        </Button>
        <Text style={{ ...text, margin: '24px 0' }}>
          In je portaal vind je tips om organisaties te vinden, geef je organisaties door en zie je je resultaten en
          vergoedingen. De afspraken voor klantenzoekers lees je hier: {infoUrl}
        </Text>
        {groupUrl ? (
          <Text style={text}>
            <b>Doe mee in onze WhatsApp-groep</b> om te sparren met de andere klantenzoekers: {groupUrl}
          </Text>
        ) : null}
        <Text style={footer}>
          Gebruik voor je klantenzoeker-account een e-mailadres waarmee je nog geen account als jongere, ouder of
          leraar hebt. Deel je code met niemand: hij is alleen voor jou. Vragen? Stuur ons een bericht via
          ceritaproject.nl/contact-ons (op deze mail kun je niet antwoorden).
        </Text>
      </Container>
    </Body>
  </Html>
)

export default PartnerWelcomeEmail
