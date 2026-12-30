/**
 * Texts of the public pages: privacy statement, house rules, terms, parents, help and organisations.
 * Written in simple Dutch for members from 13 years old. Parts in [brackets] are for the owner to fill in;
 * the legal texts are drafts that still need a check by someone who knows privacy law.
 */

/** Change this when the privacy statement or the terms change: every member is then asked to agree again. */
export const LEGAL_VERSION = "2026-11-19";

export type LegalSection = { title: string; text?: string[]; bullets?: string[] };
export type LegalPage = {
  title: string;
  emoji: string;
  intro: string;
  draft?: boolean;
  sections: LegalSection[];
  /** Shows a button to the contact form at the bottom, with this sender type selected. */
  contact?: "ouder" | "organisatie" | "jongere" | "anders";
};

export const ORG = {
  name: "CeritaProject",
  /** Fill in to show it; leave empty to leave it out. */
  kvk: "81909535",
  email: "ceritaproject@outlook.com",
};
const kvk = ORG.kvk ? ` (KvK ${ORG.kvk})` : "";

export const HELP_LINES = [
  { name: "112", what: "Direct gevaar of een noodgeval", phone: "112", href: "tel:112" },
  {
    name: "113 Zelfmoordpreventie",
    what: "Denk je aan zelfmoord? Praat anoniem, dag en nacht",
    phone: "0800-0113",
    href: "https://www.113.nl",
  },
  {
    name: "De Kindertelefoon",
    what: "Voor alles waar je mee zit, tot 18 jaar",
    phone: "0800-0432",
    href: "https://www.kindertelefoon.nl",
  },
  {
    name: "Veilig Thuis",
    what: "Geweld of mishandeling thuis of zorgen daarover",
    phone: "0800-2000",
    href: "https://veiligthuis.nl",
  },
  {
    name: "MIND Korrelatie",
    what: "Psychische vragen, anoniem",
    phone: "0900-1450",
    href: "https://www.mindkorrelatie.nl",
  },
] as const;

export const PRIVACY: LegalPage = {
  title: "Privacyverklaring",
  emoji: "🔒",
  draft: true,
  contact: "anders",
  intro:
    "Hier lees je welke gegevens CeritaProject over jou bewaart, waarom, wie ze kan zien en wat jouw rechten zijn. We verkopen je gegevens nooit en er staan geen advertenties in de app.",
  sections: [
    {
      title: "Wie zijn wij?",
      text: [
        `${ORG.name}${kvk} is verantwoordelijk voor je gegevens.`,
        `We hebben geen bezoekadres: we zijn er online. Vragen over je privacy? Mail naar ${ORG.email}, gebruik het contactformulier onderaan deze pagina of stuur in de app een bericht aan de beheerders.`,
      ],
    },
    {
      title: "Welke gegevens bewaren we?",
      bullets: [
        "Je account: je e-mailadres en je wachtwoord (versleuteld, ook wij kunnen het niet lezen).",
        "Je profiel: je naam, gebruikersnaam, profielfoto en wat je over jezelf schrijft.",
        "Je geboortedatum: daarmee kom je in de goede leeftijdsgroep (13–15, 16–25 of 26–27) en zie je alleen verhalen die bij je leeftijd passen. Andere leden zien je geboortedatum niet.",
        "Wat je deelt: berichten en reacties in groepen, privéberichten, foto's, bestanden en spraakberichten.",
        "Je dagboek: tekst, foto's en spraakberichten. Je dagboek is alleen voor jou.",
        "Je gesprekken met CeritaBuddy, de AI-gesprekspartner. Die zijn alleen voor jou en verdwijnen vanzelf als je er 90 dagen niets in doet. Je kunt ze ook zelf verwijderen.",
        "Je diertje, je to-do lijstjes en je dagopdrachten.",
        "Verhalen die je instuurt, met de naam en het e-mailadres die je zelf invult en of we het mogen publiceren.",
        "Berichten die je aan de beheerders stuurt en meldingen die je doet.",
        "Bij een bestelling: je naam en adres om het te kunnen versturen. Betalen gaat via Stripe: wij zien je bankgegevens niet.",
        "Welke verhalen je hebt gelezen, bewaard of een hartje hebt gegeven (anderen zien alleen het aantal, niet van wie).",
        "Als je pushmeldingen aanzet: een code van je telefoon, zodat we je een melding kunnen sturen.",
        "Op welke dagen je de app opent: alleen de datum, niet wat je doet of hoe lang. Zo kunnen we zien of iemand die via een ambassadeur kwam een week actief was.",
        "Via welke link je bent gekomen, als je je via de link van een ambassadeur aanmeldt of een account maakt. De ambassadeur ziet alleen aantallen, nooit wie.",
        "Doe je mee als tester? Dan bewaren we je antwoorden op de testvragen. De makers van de app lezen die, zodat ze de app beter kunnen maken.",
        "Technische gegevens, zoals wanneer je inlogt. Onze hosting bewaart kort je IP-adres om de app veilig te houden.",
      ],
    },
    {
      title: "Gevoelige gegevens",
      text: [
        "Wat je schrijft over hoe je je voelt, kan iets zeggen over je gezondheid. Dat zijn extra gevoelige gegevens. We gebruiken ze alleen om de app te laten werken en om je veilig te houden. Nooit voor reclame en nooit om je te beoordelen.",
      ],
    },
    {
      title: "Waarom gebruiken we je gegevens?",
      bullets: [
        "Om de app te laten werken: inloggen, je profiel, groepen, chatten, je dagboek en je diertje.",
        "Om iedereen veilig te houden: de huisregels bewaken, meldingen afhandelen en hulp bieden als het niet goed met iemand gaat.",
        "Met jouw toestemming: een ingestuurd verhaal publiceren, pushmeldingen sturen of een spraakbericht in je dagboek omzetten naar tekst als jij daarop tikt.",
        "Omdat de wet het zegt: gegevens van bestellingen bewaren we 7 jaar voor de belastingdienst.",
      ],
    },
    {
      title: "Wie kan wat zien?",
      bullets: [
        "Leden zien je naam, gebruikersnaam, foto en wat je in een groep zet, maar alleen leden uit je eigen leeftijdsgroep.",
        "Privéberichten ziet alleen de ander in het gesprek.",
        "Je dagboek ziet niemand, ook de beheerders niet.",
        "Je gesprekken met CeritaBuddy ziet niemand, ook de beheerders niet. Beheerders zien alleen hoeveel berichten er in totaal zijn.",
        "Beheerders zien meldingen, berichten die je aan hen stuurt, ingestuurde verhalen en je naam en leeftijdsgroep. Zo kunnen ze helpen en de app veilig houden.",
        "Zorgsignalen: schrijf je in een groep, reactie of privébericht woorden over zelfmoord of jezelf pijn doen? Dan ziet een beheerder dat stukje tekst, zodat iemand je kan helpen. Verder lezen beheerders je privéberichten niet.",
        "Organisaties waarmee we samenwerken, krijgen alleen anonieme cijfers (bijvoorbeeld hoeveel jongeren de app gebruiken). Nooit namen of berichten. Groepjes kleiner dan 5 laten we niet zien.",
      ],
    },
    {
      title: "Welke diensten gebruiken we?",
      text: [
        "Voor de app werken we samen met deze bedrijven. Zij mogen je gegevens alleen gebruiken om de app te laten werken:",
      ],
      bullets: [
        "Supabase: de database en de opslag van foto's en bestanden.",
        "Vercel: de website en de server van de app.",
        "Stripe: betalingen in de shop.",
        "Google Firebase: pushmeldingen op je telefoon.",
        "Resend: e-mails om je account te bevestigen of je wachtwoord te herstellen.",
        "Anthropic (Verenigde Staten): de antwoorden en de veiligheidscheck van CeritaBuddy als jij daarmee praat. We sturen alleen je berichten en je leeftijdsgroep mee, niet je naam of geboortedatum. Anthropic gebruikt deze gegevens niet om zijn eigen AI te trainen en verwijdert ze standaard binnen 30 dagen.",
        "OpenAI (Verenigde Staten): spraak omzetten naar tekst in je dagboek, alleen als jij daarop tikt en beheerders helpen om een melding snel te begrijpen. OpenAI gebruikt deze gegevens niet om zijn eigen AI te trainen.",
        "Spotify, YouTube en Apple Music: de muziekspelers bij Ontdekken → Muziek. Die laden pas als jij op Luisteren tikt; die dienst kan dan cookies plaatsen. YouTube gebruiken we in de privacyvriendelijke stand.",
      ],
    },
    {
      title: "Hoe lang bewaren we je gegevens?",
      bullets: [
        "Zolang je een account hebt.",
        "Verwijder je je account (Profiel → Account verwijderen), dan wissen we je account en wat je hebt gedeeld meteen. Alleen bestelgegevens bewaren we 7 jaar, omdat de wet dat zegt.",
        "Back-ups worden na 7 dagen automatisch gewist.",
      ],
    },
    {
      title: "De wachtlijst",
      text: [
        "Zet je je op de wachtlijst (app.ceritaproject.nl/wachtlijst)? Dan bewaren we je e-mailadres, je leeftijd en wat voor telefoon je hebt. We gebruiken dat alleen om je één keer te mailen wanneer je de app kunt downloaden. Daarna halen we je van de lijst. Ben je jonger dan 16? Dan vragen we of je ouder of verzorger het goed vindt. Meld je je aan als ouder of verzorger? Dan vragen we geen leeftijd, alleen je e-mailadres en wat voor telefoon je hebt.",
        `Wil je eerder van de lijst af? Mail naar ${ORG.email}.`,
      ],
    },
    {
      title: "Ambassadeurs (18+)",
      text: [
        "Ben je ambassadeur? Dan bewaren we ook je eigen code voor je link, je punten of je akkoord ging met de afspraken en wat je instuurt voor een challenge: een link naar je post of een foto. Foto's staan in een afgeschermde opslag: alleen jij en de beheerders kunnen ze zien.",
        "Je ziet alleen aantallen: hoeveel mensen zich via jouw link aanmeldden, hoeveel daarvan een week actief waren en hoeveel nieuwe ambassadeurs via jou kwamen. Je ziet nooit wie dat zijn.",
        "In de Hall of Fame sta je alleen als je dat zelf aanzet en dan alleen met je naam, profielfoto, sinds wanneer je ambassadeur bent en je punten. Je kunt het altijd weer uitzetten.",
      ],
    },
    {
      title: "Ouders en verzorgers",
      text: [
        "Heb je een ouder-account? Dan bewaren we geen geboortedatum. Je kiest alleen de leeftijdsgroep(en) van je kind(eren), nooit een naam of geboortedatum. Je dagboek, je diertje, je stemmingen en je voortgang in de handleidingen zijn alleen voor jou. Beheerders zien alleen totalen, nooit wie wat deed. Als ouder zie je niets van de jongeren in de app, ook niet van je eigen kind.",
      ],
    },
    {
      title: "Leraren, trainers en jongerenwerkers",
      text: [
        "Heb je een account voor de lessen? Dan bewaren we je naam, je e-mailadres, de code van je school of organisatie en voor welke groepen je de lessen wilt zien. We tellen hoe vaak de lessen van een school of organisatie worden gedownload, niet wie ze downloadt. Je dagboek is alleen voor jou. Je ziet niets van de jongeren in de app.",
      ],
    },
    {
      title: "Intake voor scholen en organisaties",
      text: [
        "Doet u de intake op onze website? Dan bewaren we de naam van uw school of organisatie, de plaats, uw naam, functie, e-mailadres, eventueel uw telefoonnummer, hoe u bericht wilt krijgen en uw antwoorden. Alleen de beheerders van CeritaProject zien dit. We gebruiken het alleen om contact met u op te nemen over de intake. Kwam u via de link van een klantenzoeker, dan ziet die klantenzoeker ook de naam van de organisatie en uw contactgegevens, om de samenwerking te volgen.",
      ],
    },
    {
      title: "Klantenzoekers (18+)",
      text: [
        "Meld je je aan als klantenzoeker? Dan bewaren we je naam, e-mailadres, wat je in het formulier invult (telefoonnummer, woonplaats, voor welk merk je wilt werken en wat je nog kwijt wilt) en je antwoorden en uitslag van de test. Alleen de beheerders van CeritaProject lezen je aanmelding. We gebruiken die alleen om te kijken of het past en om contact met je op te nemen. Wijzen we je aanmelding af, dan kun je ons altijd vragen je gegevens te verwijderen.",
        "Ben je klantenzoeker? Dan bewaren we ook de klanten die je doorgeeft voor CeritaProject of CeritaStudio, met de naam en zakelijke contactgegevens van je contactpersoon en wat je ermee verdient. Doe je mee in de WhatsApp-groep, dan zien de andere leden daar je telefoonnummer; die groep loopt via WhatsApp, niet via de app. Jij en de beheerders zien die gegevens, verder niemand. We nemen alleen contact op met contactpersonen die ervan weten. Een contactpersoon kan ons altijd vragen zijn of haar gegevens te verwijderen.",
        "Een klantenzoeker-account heeft geen geboortedatum en ziet niets van de jongeren in de app.",
      ],
    },
    {
      title: "Ben je jonger dan 16?",
      text: [
        "Dan moet je ouder of verzorger het goed vinden dat je CeritaProject gebruikt. Daarom vragen we je dat bij het aanmelden. Op de pagina 'Voor ouders' lezen je ouders wat CeritaProject is.",
      ],
    },
    {
      title: "Jouw rechten",
      bullets: [
        "Je mag vragen welke gegevens we van je hebben.",
        "Je mag gegevens laten verbeteren of laten wissen. Je account verwijderen kan zelf in de app.",
        "Je mag bezwaar maken tegen hoe we je gegevens gebruiken.",
        `Stuur je vraag naar ${ORG.email}. We antwoorden binnen een maand.`,
        "Ben je het niet met ons eens? Dan mag je een klacht indienen bij de Autoriteit Persoonsgegevens (autoriteitpersoonsgegevens.nl).",
      ],
    },
    {
      title: "Beveiliging",
      text: [
        "Je gegevens worden versleuteld verstuurd. De database is zo ingesteld dat iedereen alleen ziet wat hij of zij mag zien. Foto's en bestanden staan in een afgeschermde opslag.",
      ],
    },
    {
      title: "Veranderingen",
      text: [
        "Passen we deze privacyverklaring aan, dan zie je dat in de app en vragen we je opnieuw om akkoord te gaan.",
      ],
    },
  ],
};

/** Public page the app stores ask for: how to delete your account and what happens to your data. */
export const ACCOUNT_DELETION: LegalPage = {
  title: "Account verwijderen",
  emoji: "🚪",
  intro:
    "Wil je stoppen met CeritaProject? Dan kun je je account en je gegevens zelf verwijderen. Zo werkt het.",
  sections: [
    {
      title: "In de app (het snelst)",
      bullets: [
        "Open CeritaProject en log in.",
        "Ga naar Profiel en open onderaan het blok 🚪 Account.",
        "Tik op Account verwijderen en bevestig. Je account is dan meteen weg.",
      ],
    },
    {
      title: "Kun je niet meer inloggen?",
      text: [
        `Stuur een mail naar ${ORG.email} vanaf het e-mailadres van je account, met als onderwerp "Account verwijderen". We verwijderen je account binnen 30 dagen en laten je weten wanneer het gedaan is.`,
      ],
    },
    {
      title: "Wat wordt er verwijderd?",
      bullets: [
        "Je profiel, je gebruikersnaam, je foto en je instellingen",
        "Je berichten in groepen en privéchats, je reacties en je ingestuurde verhalen",
        "Je dagboek, stemmingen, veiligheidsplan, brieven aan jezelf en je diertje",
        "Je foto's, spraakberichten en bestanden",
        "Je anonieme vragen en je meldingen",
        "Als ambassadeur: je code, je punten, je inzendingen en de foto's die je instuurde",
        "Via welke link je bent gekomen en op welke dagen je de app opende",
        "Je antwoorden op de testvragen, als je tester was",
      ],
    },
    {
      title: "Wat blijft er bewaard?",
      bullets: [
        "Bestellingen uit de CeritaShop: die moeten we volgens de wet 7 jaar bewaren voor de boekhouding.",
        "Antwoorden en beslissingen van beheerders en coaches blijven staan, maar niet meer gekoppeld aan jou.",
      ],
    },
  ],
  contact: "jongere",
};

export const HOUSE_RULES: LegalPage = {
  title: "Huisregels",
  emoji: "💛",
  intro: "CeritaProject is een veilige plek voor iedereen. Daarom hebben we samen deze afspraken.",
  sections: [
    {
      title: "Zo gaan we met elkaar om",
      bullets: [
        "Wees lief en respectvol, ook als je het ergens niet mee eens bent.",
        "Iedereen hoort erbij: geen pesten, schelden, discriminatie of buitensluiten.",
        "Luister naar elkaar en oordeel niet. Iedereen heeft zijn eigen verhaal.",
        "Geef geen medisch advies. Zeg liever: 'praat erover met iemand die je vertrouwt'.",
      ],
    },
    {
      title: "Jouw veiligheid",
      bullets: [
        "Deel geen adres, school, telefoonnummer, wachtwoorden of andere dingen waarmee iemand je kan vinden.",
        "Spreek niet af met iemand die je alleen van internet kent.",
        "Iemand vraagt om foto's, geld of geheimen? Stop het gesprek en meld het.",
        "Zie je iets wat niet goed voelt? Tik op 'melden'. Je melding is anoniem.",
      ],
    },
    {
      title: "Wat mag niet",
      bullets: [
        "Seksuele berichten of foto's.",
        "Geweld, bedreigingen of haat.",
        "Uitleg over hoe je jezelf pijn doet of iemand anders daartoe aanmoedigen.",
        "Foto's of filmpjes van wonden, zelfbeschadiging of wapens, ook niet om te laten zien hoe het met je gaat. Zulke beelden kunnen anderen erg veel angst geven.",
        "Drugs of alcohol aanprijzen.",
        "Reclame, spam of nepaccounts.",
        "Berichten of foto's van anderen delen zonder dat ze het goed vinden.",
      ],
    },
    {
      title: "Gaat het niet goed met je?",
      text: [
        "Je mag delen hoe je je voelt, ook als het zwaar is. Schrijf je over zelfmoord of jezelf pijn doen? Dan ziet een beheerder dat, zodat we je naar de juiste hulp kunnen wijzen.",
        "CeritaProject is geen crisisdienst. Coaches en beheerders bieden een luisterend oor en advies dat bij je past, maar geen behandeling of crisishulp, en ze zijn er niet dag en nacht. Heb je nu meteen hulp nodig? Bel of chat met 113 (0800-0113, dag en nacht), de Kindertelefoon (0800-0432) of bij direct gevaar 112. Kijk ook bij 'Hulp nodig?' in de app.",
      ],
    },
    {
      title: "Wat doen de beheerders?",
      bullets: [
        "Ze lezen meldingen en helpen als iets niet goed gaat.",
        "Ze kunnen berichten verbergen, iemand waarschuwen, een time-out geven of iemand uit de app halen.",
        "Je herkent een beheerder aan het schildje 🛡️ bij de profielfoto.",
        "Coaches 🎓 zijn er voor een luisterend oor en passend advies. Voor behandeling of crisishulp verwijzen ze je door naar hulp die daarvoor is.",
      ],
    },
  ],
};

export const TERMS: LegalPage = {
  title: "Gebruiksvoorwaarden",
  emoji: "📄",
  draft: true,
  contact: "anders",
  intro: "Dit zijn de afspraken als je CeritaProject gebruikt.",
  sections: [
    {
      title: "Wie zijn wij?",
      text: [`De app wordt gemaakt door ${ORG.name}${kvk}. Je bereikt ons via ${ORG.email}.`],
    },
    {
      title: "Wie mag meedoen?",
      bullets: [
        "Jongeren van 13 tot en met 27 jaar.",
        "Ben je jonger dan 16? Dan moet je ouder of verzorger het goed vinden.",
        "Je vult je echte geboortedatum in en hebt maar één account.",
      ],
    },
    {
      title: "Wat je deelt",
      bullets: [
        "Wat je schrijft of deelt, blijft van jou.",
        "Je geeft ons toestemming om het in de app te laten zien aan de mensen voor wie het bedoeld is.",
        "Een verhaal dat je instuurt, publiceren we alleen als jij daar toestemming voor geeft. We kunnen het wat inkorten of herkenbare dingen eruit halen.",
        "Je houdt je aan de huisregels. Doe je dat niet, dan mogen we berichten verbergen of je account (tijdelijk) blokkeren.",
      ],
    },
    {
      title: "Geen vervanging voor hulp",
      text: [
        "CeritaProject is een plek om te delen en steun te vinden. Het is geen hulpverlening en geen vervanging voor een arts, psycholoog of andere professional. Heb je hulp nodig? Kijk bij 'Hulp nodig?'.",
      ],
    },
    {
      title: "De shop",
      bullets: [
        "Prijzen staan in de shop, inclusief btw.",
        "Betalen gaat veilig via Stripe.",
        "Fysieke producten mag je binnen 14 dagen na ontvangst terugsturen, zonder reden. Dat vraag je aan in de app: Shop → Mijn bestellingen → Retourneren. We mailen je dan het retouradres.",
        "Stuur het product ongebruikt en in de originele verpakking terug. De verzendkosten voor het terugsturen betaal je zelf.",
        "Je krijgt het hele bedrag terug, binnen 14 dagen nadat we het pakketje hebben ontvangen. De punten voor je diertje die je met die bestelling kreeg, gaan er dan weer af.",
        `Klopt er iets niet met je bestelling? Mail naar ${ORG.email}.`,
      ],
    },
    {
      title: "Je account stoppen",
      text: [
        "Je kunt altijd stoppen: Profiel → Account verwijderen. Wij kunnen je account stoppen als je je niet aan de huisregels of deze voorwaarden houdt.",
      ],
    },
    {
      title: "Overig",
      bullets: [
        "We doen ons best om de app goed te laten werken, maar kunnen niet beloven dat hij altijd werkt.",
        "We kunnen deze voorwaarden aanpassen. Dan vragen we je opnieuw om akkoord te gaan.",
        "Op deze voorwaarden is Nederlands recht van toepassing.",
      ],
    },
  ],
};

export const PARENTS: LegalPage = {
  title: "Voor ouders en verzorgers",
  emoji: "👨‍👩‍👧",
  contact: "ouder",
  intro:
    "Uw kind wil CeritaProject gebruiken. Hier leest u wat de app is, hoe we jongeren veilig houden en wat er met hun gegevens gebeurt.",
  sections: [
    {
      title: "Wat is CeritaProject?",
      text: [
        "CeritaProject is een app voor jongeren van 13 tot 27 jaar. Jongeren lezen echte verhalen van leeftijdsgenoten, delen wat ze meemaken en steunen elkaar. Er is een privé dagboek, een virtueel huisdiertje met dagelijkse taakjes en er zijn podcasts en artikelen over mentale gezondheid.",
      ],
    },
    {
      title: "Een eigen omgeving voor ouders",
      text: [
        "Ook als ouder of verzorger kunt u een account maken op app.ceritaproject.nl. Kies bij het aanmelden voor ‘Ik ben ouder of verzorger’. U krijgt dan elke dag een klein opdrachtje voor uzelf, een tip om uw kind te laten merken dat u er bent en u kunt uw eigen stemming bijhouden.",
        "Ouders zien niets van de groepen, chats of gegevens van jongeren, ook niet van hun eigen kind. Zo blijft de app voor jongeren een veilige plek.",
      ],
    },
    {
      title: "Hoe houden we jongeren veilig?",
      bullets: [
        "Leeftijdsgroepen: jongeren van 13–15 zien alleen leeftijdsgenoten. Ze komen niet in contact met volwassen leden.",
        "Verhalen over heel zware onderwerpen zijn pas te zien vanaf 16 jaar.",
        "Privéchatten kan alleen na een verzoek dat de ander accepteert en je kunt iemand blokkeren.",
        "Beheerders lezen meldingen en kunnen berichten verbergen, waarschuwen of iemand uit de app halen.",
        "Zorgsignalen: schrijft een jongere over zelfmoord of zichzelf pijn doen, dan krijgt hij of zij meteen hulpnummers te zien en ziet een beheerder het bericht.",
        "Geen advertenties en we verkopen geen gegevens.",
      ],
    },
    {
      title: "Privacy",
      text: [
        "We bewaren alleen wat nodig is om de app te laten werken. Het dagboek is privé, ook voor de beheerders. In de privacyverklaring leest u precies welke gegevens we bewaren en welke rechten u en uw kind hebben.",
      ],
    },
    {
      title: "Toestemming",
      text: [
        "Is uw kind jonger dan 16? Dan vragen we bij het aanmelden of u ervan weet en het goed vindt. Heeft u vragen, wilt u dat we het account verwijderen of wilt u meer weten? Stuur ons dan een bericht met het formulier onderaan deze pagina.",
        `Mailen kan ook: ${ORG.email}`,
      ],
    },
    {
      title: "Wat kunt u zelf doen?",
      bullets: [
        "Praat met uw kind over wat het in de app leest en deelt.",
        "Spreek af dat uw kind nooit adres, school of telefoonnummer deelt en niet afspreekt met onbekenden.",
        "Maakt u zich zorgen over uw kind? Bel de Kindertelefoon voor tips (0800-0432) of uw huisarts.",
      ],
    },
  ],
};

export const ORGANISATIONS: LegalPage = {
  title: "Voor organisaties",
  emoji: "🤝",
  contact: "organisatie",
  intro:
    "Werkt u met jongeren, bijvoorbeeld als school, gemeente, jongerenwerk of hulpverlening? CeritaProject werkt graag met u samen.",
  sections: [
    {
      title: "Wat is CeritaProject?",
      text: [
        "Een veilige app waarin jongeren van 13 tot 27 jaar hun verhaal delen, verhalen van leeftijdsgenoten lezen en elkaar steunen. Met een privé dagboek, dagelijkse kleine opdrachten, een virtueel huisdiertje dat helpt met structuur, breinspelletjes, artikelen, podcasts en interviews.",
      ],
    },
    {
      title: "Wat jongeren ons vertellen",
      text: [
        "CeritaProject is gebouwd op wat jongeren zelf aangeven. In onze enquête onder 44 jongeren (de grootste groep was 16–18 jaar) zagen we:",
      ],
      bullets: [
        "84% voelt zich soms of vaak niet helemaal zichzelf.",
        "61% is bang dat anderen hen raar vinden; 52% noemt verlegenheid als drempel.",
        "Jongeren willen vooral meer zelfvertrouwen (55%), gelijkgestemden ontmoeten (52%), iemand om mee te praten (50%) en hun verhaal kunnen delen (50%).",
        "73% gaf het concept 4 of 5 sterren (gemiddeld 4,0 van 5).",
        "In onze bestaande community voelde 85% zich meestal of volledig veilig (gemiddelde waardering 4,2 van 5).",
        "Pesten, discriminatie, uitsluiting en grensoverschrijdend gedrag zijn de grootste afknappers. Daarom staan veiligheid en moderatie bij ons voorop.",
      ],
    },
    {
      title: "Veiligheid voorop",
      bullets: [
        "Aparte leeftijdsgroepen (13–15, 16–25, 26–27): jonge leden komen niet in contact met volwassenen.",
        "Zware verhalen alleen vanaf 16 jaar.",
        "Moderatie door beheerders, met meldknop, waarschuwingen en time-outs.",
        "Zorgsignalen: woorden over zelfmoord of zelfbeschadiging worden direct zichtbaar voor een beheerder en de jongere krijgt hulpnummers te zien.",
        "Doorverwijzing naar 113, de Kindertelefoon en Veilig Thuis.",
      ],
    },
    {
      title: "Privacy",
      bullets: [
        "Gegevens worden alleen gebruikt om de app te laten werken. Geen advertenties, geen verkoop van gegevens.",
        "Partners krijgen alleen anonieme cijfers en groepjes kleiner dan 5 laten we niet zien.",
        "Het dagboek is privé, ook voor beheerders.",
      ],
    },
    {
      title: "Samenwerken",
      bullets: [
        "Jongeren naar CeritaProject verwijzen.",
        "Samen content maken: podcasts, interviews of artikelen met uw professionals.",
        "Anonieme impactcijfers: hoeveel jongeren de app gebruiken en welke onderwerpen veel gelezen worden.",
      ],
    },
    {
      title: "Contact",
      text: [
        `${ORG.name}${kvk}. Mail ons op ${ORG.email} of stuur een bericht via het formulier hieronder.`,
      ],
    },
  ],
};
