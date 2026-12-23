/**
 * Leertrajecten voor ouders (de bibliotheek): vier thema's met korte lessen die altijd dezelfde
 * opbouw hebben: wat speelt er, wat kan erachter zitten, een herkenbare situatie, wat kun je
 * proberen, een reflectievraag en een kleine opdracht voor thuis. Per leeftijd staat er een tip.
 * Pure data. Algemene informatie, geen diagnose of behandeling: lessen verwijzen naar echte hulp.
 * Voortgang staat in guide_progress als 'les:<id>' (alleen voor de ouder zelf).
 */
import type { ChildBand } from "./child-age";

/** Leeftijdsfases van een les; elke leeftijdsgroep van een kind valt in één fase. */
export type LessonAge = "klein" | "tiener" | "groot";
export const LESSON_AGE_LABEL: Record<LessonAge, string> = {
  klein: "Tot 10 jaar",
  tiener: "10 tot 16 jaar",
  groot: "16 jaar en ouder",
};
export const ageOfBand = (band: ChildBand): LessonAge =>
  band === "0-3" || band === "4-9"
    ? "klein"
    : band === "10-12" || band === "13-15"
      ? "tiener"
      : "groot";

export type Lesson = {
  id: string;
  emoji: string;
  title: string;
  minutes: number;
  /** Wat speelt er? */
  speelt: string;
  /** Wat kan erachter zitten? Mogelijkheden, nooit conclusies. */
  achter: string[];
  /** Een herkenbare situatie uit het dagelijks leven. */
  situatie: string;
  /** Wat kun je proberen? */
  proberen: string[];
  /** Een tip per leeftijdsfase. */
  perLeeftijd: Record<LessonAge, string>;
  /** Een vraag om bij stil te staan; het antwoord bewaart de ouder alleen voor zichzelf. */
  reflectie: string;
  /** Eén kleine opdracht voor thuis. */
  opdracht: string;
};

export type Track = {
  id: string;
  emoji: string;
  title: string;
  summary: string;
  lessons: Lesson[];
};

export const TRACKS: Track[] = [
  {
    id: "emoties",
    emoji: "🌦️",
    title: "Emoties begrijpen",
    summary: "Gevoelens herkennen en bespreekbaar maken. Bij je kind en bij jezelf.",
    lessons: [
      {
        id: "gedrag-is-een-signaal",
        emoji: "🔎",
        title: "Gedrag is vaak een signaal",
        minutes: 5,
        speelt:
          "Je kind doet iets wat je lastig vindt: schreeuwen, deuren dichtslaan, niets meer zeggen. Het is verleidelijk om alleen op het gedrag te reageren. Maar gedrag is vaak de buitenkant van iets wat je kind (nog) niet onder woorden kan brengen.",
        achter: [
          "Je kind is moe, heeft honger of heeft een drukke dag gehad.",
          "Er speelt iets op school, met vrienden of online dat je nog niet weet.",
          "Je kind voelt zich niet gezien of gehoord.",
          "Je kind weet zelf ook niet goed wat het voelt.",
        ],
        situatie:
          "Je dochter komt thuis, gooit haar tas in de gang en snauwt als je vraagt hoe het ging. Je eerste neiging is: “Zo praat je niet tegen mij.”",
        proberen: [
          "Benoem eerst wat je ziet zonder oordeel: “Je lijkt echt balen.”",
          "Wacht met de grens tot de ergste spanning eruit is.",
          "Vraag later, op een rustig moment, wat er was.",
          "Wees nieuwsgierig in plaats van zeker: “Kan het zijn dat…?”",
        ],
        perLeeftijd: {
          klein:
            "Jonge kinderen hebben nog weinig woorden voor gevoelens. Help ze met een keuze: “Ben je boos of verdrietig?”",
          tiener:
            "Tieners trekken zich vaak terug. Een korte opmerking (“Ik zie dat het een rotdag was, ik ben er als je wilt”) werkt beter dan doorvragen.",
          groot:
            "Oudere jongeren willen serieus genomen worden. Vraag wat ze nodig hebben: luisteren, meedenken of even met rust gelaten worden.",
        },
        reflectie:
          "Welk gedrag van je kind raakt jou het meest? En wat zou erachter kunnen zitten?",
        opdracht:
          "Kies vandaag één moment waarop je eerst benoemt wat je ziet voordat je reageert.",
      },
      {
        id: "gevoelens-een-naam-geven",
        emoji: "🏷️",
        title: "Gevoelens een naam geven",
        minutes: 5,
        speelt:
          "Een gevoel dat een naam heeft, wordt vaak een beetje kleiner. Kinderen leren dat vooral door het voorbeeld van volwassenen die gevoelens rustig benoemen.",
        achter: [
          "Je kind kent niet veel woorden voor gevoelens.",
          "Je kind heeft geleerd dat sommige gevoelens “niet mogen”.",
          "Gevoelens lopen door elkaar: boos en verdrietig tegelijk.",
        ],
        situatie:
          "Je zoon is ontroostbaar omdat zijn vriendje niet kan spelen. Je zegt: “Ach joh, morgen kan het toch weer.” Hij huilt harder.",
        proberen: [
          "Erken het gevoel voordat je oplost: “Je had je er zo op verheugd.”",
          "Gebruik zelf gevoelswoorden: “Ik ben een beetje gespannen vandaag.”",
          "Vertel dat alle gevoelens mogen, niet al het gedrag.",
        ],
        perLeeftijd: {
          klein: "Gebruik plaatjes, knuffels of kleuren: “Hoe kleur voelt je buik nu?”",
          tiener:
            "Tieners vinden gevoelswoorden soms ongemakkelijk. Gebruik een schaal: “Hoe was je dag van 1 tot 10?”",
          groot: "Deel eerlijk iets van jezelf. Dat nodigt meer uit dan vragen stellen.",
        },
        reflectie: "Welke gevoelens mochten er vroeger bij jou thuis wel en welke niet?",
        opdracht: "Benoem vandaag hardop één eigen gevoel waar je kind bij is.",
      },
      {
        id: "boosheid-zonder-strijd",
        emoji: "🌋",
        title: "Als je kind boos wordt",
        minutes: 6,
        speelt:
          "Boosheid is een gewoon gevoel. Het vertelt vaak dat er een grens is overschreden of dat iets oneerlijk voelt. Het lastige is dat boosheid bij je kind ook jouw boosheid kan oproepen.",
        achter: [
          "Je kind voelt zich onrechtvaardig behandeld.",
          "Onder de boosheid zit teleurstelling, schaamte of angst.",
          "Je kind heeft te veel prikkels gehad.",
        ],
        situatie:
          "Je zegt dat de telefoon weg moet voor het eten. Je kind roept dat je de strengste ouder ter wereld bent en loopt boos weg.",
        proberen: [
          "Blijf zelf zo rustig mogelijk. Je hoeft nu niet te winnen.",
          "Zeg wat je ziet en wat blijft staan: “Je bent boos. De telefoon gaat toch weg tijdens het eten.”",
          "Praat er later over, als iedereen weer rustig is.",
          "Is het onveilig (slaan, gooien)? Zorg eerst voor veiligheid en praat daarna.",
        ],
        perLeeftijd: {
          klein:
            "Blijf dichtbij. Een driftbui gaat over; jouw rust helpt je kind weer tot rust te komen.",
          tiener:
            "Geef ruimte om af te koelen. Een deur die dichtgaat is niet altijd een deur die dicht blijft.",
          groot: "Vraag achteraf: “Wat had je op dat moment van mij nodig?”",
        },
        reflectie: "Wat gebeurt er in jouw lijf als je kind boos op je is?",
        opdracht:
          "Spreek met jezelf een rustzin af die je de volgende keer zegt, bijvoorbeeld: “We praten straks verder.”",
      },
      {
        id: "zorgen-en-angst",
        emoji: "🌫️",
        title: "Zorgen en spanning bij je kind",
        minutes: 6,
        speelt:
          "Elk kind maakt zich weleens zorgen. Soms gaat het vanzelf over, soms wordt de spanning groter en gaat je kind dingen vermijden. Geruststellen voelt logisch, maar helpt niet altijd.",
        achter: [
          "Je kind weet niet wat er gaat gebeuren en dat voelt onveilig.",
          "Iets is eerder misgegaan en je kind is bang dat het opnieuw gebeurt.",
          "Je kind voelt druk om het goed te doen.",
        ],
        situatie:
          "Je kind heeft ’s avonds buikpijn voor een toets. Jij zegt: “Je hoeft niet zenuwachtig te zijn, je kunt het best.” De buikpijn blijft.",
        proberen: [
          "Neem de zorg serieus: “Je bent er echt mee bezig, hè?”",
          "Vraag wat het ergste is dat je kind verwacht en wat het dan zou kunnen doen.",
          "Help met kleine stapjes in plaats van het spannende helemaal te vermijden.",
          "Blijven de klachten lang of worden ze erger? Bespreek het met de huisarts of het CJG.",
        ],
        perLeeftijd: {
          klein: "Maak het voorspelbaar: vertel van tevoren wat er gaat gebeuren.",
          tiener: "Vraag of je kind wil dat je meedenkt of alleen luistert.",
          groot: "Help je kind zelf een plan te maken in plaats van het voor ze op te lossen.",
        },
        reflectie: "Herken je bij jezelf de neiging om spanning weg te nemen voor je kind?",
        opdracht:
          "Vraag deze week één keer: “Waar maak je je weleens zorgen over?” en luister alleen.",
      },
    ],
  },
  {
    id: "verbinding",
    emoji: "💞",
    title: "Communicatie en verbinding",
    summary: "Luisteren, praten en elkaar begrijpen, ook als het even schuurt.",
    lessons: [
      {
        id: "luisteren-zonder-oplossen",
        emoji: "👂",
        title: "Luisteren zonder meteen op te lossen",
        minutes: 5,
        speelt:
          "Als je kind iets vertelt, wil je helpen. Maar een snel advies kan voelen alsof je kind niet gehoord wordt. Vaak wil je kind eerst gewoon zijn verhaal kwijt.",
        achter: [
          "Je kind wil vooral begrepen worden, nog geen oplossing.",
          "Je kind test of het veilig is om meer te vertellen.",
          "Je kind wil het zelf leren oplossen.",
        ],
        situatie:
          "Je kind vertelt dat een vriendin gemeen deed. Jij zegt meteen: “Dan moet je gewoon met iemand anders gaan spelen.” Het gesprek is voorbij.",
        proberen: [
          "Vat samen wat je hoort: “Dus ze deed alsof je er niet was.”",
          "Vraag door met open vragen: “Wat deed dat met je?”",
          "Vraag of je kind advies wil voordat je het geeft.",
          "Leg je telefoon weg en kijk je kind aan (of juist niet, als dat makkelijker praat).",
        ],
        perLeeftijd: {
          klein: "Ga op ooghoogte zitten en herhaal wat je kind zegt in eigen woorden.",
          tiener:
            "Tieners praten vaak makkelijker naast je: in de auto, tijdens het koken of een wandeling.",
          groot: "Laat merken dat je hun oordeel vertrouwt: “Wat denk jij dat je kunt doen?”",
        },
        reflectie: "Wanneer voelde jij je laatst echt gehoord? Wat deed die ander?",
        opdracht:
          "Neem vandaag vijf minuten om naar je kind te luisteren zonder telefoon, oordeel of oplossing.",
      },
      {
        id: "kleine-momenten",
        emoji: "✨",
        title: "De kracht van kleine momenten",
        minutes: 4,
        speelt:
          "Verbinding ontstaat niet in één groot gesprek, maar in veel kleine momenten: een grapje, samen eten, even naast elkaar zitten. Die momenten maken het later makkelijker om over moeilijke dingen te praten.",
        achter: [
          "In drukke weken blijven er vooral “regelgesprekken” over.",
          "Je kind laat vaak kleine uitnodigingen zien die makkelijk gemist worden.",
        ],
        situatie:
          "Je kind laat je een filmpje zien terwijl jij de was doet. Je zegt “Leuk” zonder te kijken. Je kind loopt weg.",
        proberen: [
          "Reageer op kleine uitnodigingen: kijk even echt mee.",
          "Plan een vast klein moment per week, samen iets doen wat je kind leuk vindt.",
          "Laat merken dat je aan je kind denkt: een briefje, een berichtje, een knipoog.",
        ],
        perLeeftijd: {
          klein: "Tien minuten spelen waarbij je kind de baas is, doet meer dan je denkt.",
          tiener:
            "Interesseer je in hun wereld: muziek, games, series. Vraag of ze je iets willen laten zien.",
          groot: "Een kop koffie of samen boodschappen doen kan al een mooi moment zijn.",
        },
        reflectie: "Wanneer voelde jij je deze week het meest verbonden met je kind?",
        opdracht:
          "Zeg vandaag één keer “ja” tegen een kleine uitnodiging van je kind en geef er je volle aandacht aan.",
      },
      {
        id: "als-je-kind-niet-praat",
        emoji: "🤐",
        title: "Als je kind weinig vertelt",
        minutes: 5,
        speelt:
          "“Hoe was school?” “Goed.” Veel ouders herkennen het. Weinig vertellen is niet altijd een teken dat er iets mis is, maar het kan wel voelen alsof je je kind kwijtraakt.",
        achter: [
          "Je kind is moe en heeft even geen zin om te praten.",
          "De vraag is te groot of te algemeen.",
          "Je kind wil dingen zelf uitzoeken, wat past bij opgroeien.",
          "Er speelt iets waar je kind zich voor schaamt.",
        ],
        situatie:
          "Je zoon zit na school direct op zijn kamer. Op al je vragen krijg je één woord terug.",
        proberen: [
          "Stel kleinere, concrete vragen: “Wat was het grappigste vandaag?”",
          "Vertel zelf iets over jouw dag.",
          "Kies momenten waarop je kind uit zichzelf vaker praat, zoals voor het slapengaan.",
          "Merk je dat je kind zich ook buitenshuis terugtrekt, slecht slaapt of somber is? Praat erover met de huisarts of het CJG.",
        ],
        perLeeftijd: {
          klein: "Vraag tijdens het spelen of in bad. Dan praten jonge kinderen vaak vanzelf.",
          tiener: "Accepteer korte antwoorden. Blijf beschikbaar zonder te pushen.",
          groot: "Respecteer hun privacy en laat merken dat je deur altijd openstaat.",
        },
        reflectie: "Wat zou je kind nodig hebben om makkelijker iets aan jou te vertellen?",
        opdracht:
          "Stel vandaag een vraag uit “Vraag het je kind eens” en wees tevreden met elk antwoord.",
      },
      {
        id: "herstellen-na-ruzie",
        emoji: "🩹",
        title: "Herstellen na een ruzie",
        minutes: 5,
        speelt:
          "Ruzie hoort bij elk gezin. Wat het verschil maakt, is wat er daarna gebeurt. Als jij laat zien hoe je het weer goedmaakt, leert je kind dat een relatie tegen een stootje kan.",
        achter: [
          "Je bent zelf geschrokken van hoe je reageerde.",
          "Je kind weet niet hoe het de eerste stap moet zetten.",
          "Je bent bang dat sorry zeggen je gezag kost.",
        ],
        situatie:
          "Je hebt geschreeuwd tegen je kind. Het is stil in huis en jullie ontwijken elkaar.",
        proberen: [
          "Zet zelf de eerste stap: “Ik was te boos. Dat spijt me.”",
          "Neem verantwoordelijkheid voor jouw deel, zonder de grens zelf in te trekken.",
          "Vraag hoe je kind het heeft beleefd.",
          "Bedenk samen wat jullie de volgende keer anders willen doen.",
        ],
        perLeeftijd: {
          klein: "Een knuffel en een kort “sorry dat ik zo boos was” is genoeg.",
          tiener: "Een berichtje kan soms makkelijker zijn dan een gesprek.",
          groot: "Praat als gelijken over wat er gebeurde en wat jullie allebei nodig hebben.",
        },
        reflectie: "Hoe werd er vroeger bij jou thuis iets goedgemaakt na een ruzie?",
        opdracht: "Denk aan een recent conflict. Is er nog iets wat je wilt zeggen of goedmaken?",
      },
    ],
  },
  {
    id: "grenzen",
    emoji: "🧭",
    title: "Grenzen zonder strijd",
    summary: "Duidelijk zijn zonder de verbinding te verliezen.",
    lessons: [
      {
        id: "grenzen-geven-veiligheid",
        emoji: "🏡",
        title: "Grenzen geven veiligheid",
        minutes: 5,
        speelt:
          "Grenzen zijn geen straf. Ze geven kinderen houvast. Het lukt het best als je duidelijk bent over wat je verwacht en vriendelijk blijft in hoe je het zegt.",
        achter: [
          "Regels veranderen vaak of zijn niet voor iedereen duidelijk.",
          "Je kind test of de grens echt is.",
          "Je kind snapt niet waarom de regel er is.",
        ],
        situatie:
          "Elke avond is er discussie over bedtijd. De ene keer geef je toe, de andere keer niet. Het wordt steeds later.",
        proberen: [
          "Kies een paar regels die je echt belangrijk vindt en houd die vol.",
          "Leg kort uit waarom de regel er is.",
          "Blijf vriendelijk en voorspelbaar: “Ik snap dat je nog wilt, het is toch bedtijd.”",
          "Bespreek regels met je kind als het rustig is, niet midden in de discussie.",
        ],
        perLeeftijd: {
          klein: "Gebruik vaste routines en plaatjes. Voorspelbaarheid maakt grenzen makkelijker.",
          tiener:
            "Laat je kind meedenken over regels. Wat ze zelf mee bepalen, houden ze vaker vol.",
          groot: "Spreek af wat je verwacht en vertrouw ze steeds meer eigen keuzes toe.",
        },
        reflectie: "Welke grens vind jij het moeilijkst om vol te houden? Waarom?",
        opdracht: "Kies één regel en spreek met je kind af hoe jullie die deze week toepassen.",
      },
      {
        id: "nee-zeggen-met-begrip",
        emoji: "🤝",
        title: "Nee zeggen met begrip",
        minutes: 4,
        speelt:
          "Je kunt een grens stellen en tegelijk laten merken dat je begrijpt dat je kind iets anders wil. Begrip tonen is niet hetzelfde als toegeven.",
        achter: [
          "Je kind voelt zich niet begrepen en gaat daardoor harder duwen.",
          "Jij twijfelt zelf en dat merkt je kind.",
        ],
        situatie:
          "Je kind wil naar een feestje dat tot laat duurt. Jij vindt het te laat. Het gesprek wordt een welles-nietes.",
        proberen: [
          "Begin met begrip: “Ik snap dat je erbij wilt zijn.”",
          "Zeg dan de grens: “Om elf uur haal ik je op.”",
          "Zoek samen naar wat wel kan.",
          "Blijf bij je besluit als je het eenmaal hebt genomen.",
        ],
        perLeeftijd: {
          klein: "Bied twee keuzes binnen de grens: “Wil je de rode of de blauwe pyjama?”",
          tiener: "Onderhandel over details, niet over de kern van de grens.",
          groot: "Leg je zorgen uit en vraag hoe zij ze zouden oplossen.",
        },
        reflectie:
          "Lukt het jou om begrip te tonen en tegelijk nee te zeggen? Wat maakt het lastig?",
        opdracht: "Gebruik de volgende keer dat je nee zegt de zin: “Ik snap dat je… en toch…”",
      },
      {
        id: "schermtijd",
        emoji: "📱",
        title: "Schermtijd zonder dagelijkse ruzie",
        minutes: 6,
        speelt:
          "Telefoons, games en sociale media zijn een groot deel van de wereld van kinderen. Strijd erover is in veel gezinnen dagelijkse kost. Een gezamenlijke afspraak werkt meestal beter dan een verbod.",
        achter: [
          "Apps en games zijn gemaakt om je zo lang mogelijk vast te houden.",
          "Online is waar vrienden zijn; eruit gaan voelt als iets missen.",
          "Er speelt online iets (pesten, druk, contact met vreemden) waar je kind niet over durft te praten.",
        ],
        situatie:
          "Elke keer als je zegt dat de game uit moet, volgt een uitbarsting. Jij voelt je de boeman.",
        proberen: [
          "Maak samen afspraken: wanneer, hoe lang en waar (bijvoorbeeld geen telefoon op de slaapkamer).",
          "Waarschuw van tevoren: “Nog tien minuten.”",
          "Wees nieuwsgierig naar wat je kind online doet en speel eens mee.",
          "Geef zelf het goede voorbeeld met je eigen telefoon.",
          "Vertel je kind dat het altijd bij jou terechtkan als er online iets vervelends gebeurt, zonder dat de telefoon dan meteen wordt afgepakt.",
        ],
        perLeeftijd: {
          klein: "Kies samen wat je kind kijkt en kijk soms mee.",
          tiener:
            "Praat over wat ze tegenkomen: nepnieuws, druk om er perfect uit te zien, vervelende berichten.",
          groot: "Help ze zelf te merken wanneer het te veel wordt in plaats van alles te bepalen.",
        },
        reflectie: "Hoe zit het met je eigen schermtijd als je kind erbij is?",
        opdracht: "Plan een gesprek met je kind over één schermafspraak en schrijf die samen op.",
      },
      {
        id: "consequenties",
        emoji: "⚖️",
        title: "Consequenties die iets leren",
        minutes: 5,
        speelt:
          "Als een grens wordt overschreden, wil je dat je kind er iets van leert. Een consequentie werkt het best als die logisch is, in verhouding staat en niet bedoeld is om je kind zich slecht te laten voelen.",
        achter: [
          "Een straf in boosheid is vaak te zwaar of niet vol te houden.",
          "Je kind ziet geen verband tussen gedrag en gevolg.",
        ],
        situatie:
          "Je kind komt een uur te laat thuis. In je boosheid zeg je: “Je hebt een maand huisarrest.” Na drie dagen houd je het niet meer vol.",
        proberen: [
          "Wacht met een consequentie tot je zelf rustig bent.",
          "Kies iets wat logisch volgt: te laat thuis betekent de volgende keer eerder thuis.",
          "Houd het kort en houd het vol.",
          "Daarna is het klaar. Begin met een schone lei.",
        ],
        perLeeftijd: {
          klein: "Houd het direct en kort: speelgoed waarmee gegooid wordt, gaat even weg.",
          tiener: "Bespreek samen wat een eerlijk gevolg is. Daar leren ze meer van.",
          groot: "Laat ze waar het veilig is de natuurlijke gevolgen van hun keuzes ervaren.",
        },
        reflectie:
          "Wanneer heb je een consequentie gegeven waar je later spijt van had? Wat had je anders willen doen?",
        opdracht:
          "Bedenk bij een regel die vaak misgaat van tevoren welk logisch gevolg erbij hoort.",
      },
    ],
  },
  {
    id: "jij",
    emoji: "🌱",
    title: "Jij als ouder",
    summary: "Je eigen gevoelens, verwachtingen en patronen. Want jij doet ook mee.",
    lessons: [
      {
        id: "je-eigen-reactie",
        emoji: "🪞",
        title: "Waarom raakt dit mij zo?",
        minutes: 5,
        speelt:
          "Soms reageer je heftiger dan je zou willen. Vaak raakt het gedrag van je kind iets in jezelf: vermoeidheid, zorgen of iets uit je eigen jeugd.",
        achter: [
          "Je bent moe, gestrest of hebt zelf veel aan je hoofd.",
          "Het gedrag doet je denken aan iets van vroeger.",
          "Je verwachting van jezelf als ouder is heel hoog.",
        ],
        situatie:
          "Je kind morst limonade en je wordt veel bozer dan nodig is. Achteraf voel je je schuldig.",
        proberen: [
          "Merk op wat er in je lijf gebeurt voordat je reageert.",
          "Neem even afstand: “Ik ga even water drinken, dan praten we verder.”",
          "Vraag jezelf af: gaat dit over nu of over iets anders?",
          "Wees ook mild voor jezelf. Je hoeft het niet perfect te doen.",
        ],
        perLeeftijd: {
          klein: "Jonge kinderen kijken af hoe jij met spanning omgaat. Jouw rust leert ze rust.",
          tiener:
            "Tieners kunnen precies de knoppen vinden die je raken. Dat is meestal niet persoonlijk bedoeld.",
          groot: "Je kunt met oudere kinderen eerlijk delen wat iets met jou doet.",
        },
        reflectie:
          "In welke situatie reageer je vaak heftiger dan je zou willen? Wat gebeurt er dan in jou?",
        opdracht:
          "Kies een stopwoord of -gebaar voor jezelf voor het volgende moment dat je voelt dat je boos wordt.",
      },
      {
        id: "goed-genoeg",
        emoji: "💛",
        title: "Goed genoeg is goed",
        minutes: 4,
        speelt:
          "Er is veel informatie over hoe je het “goed” doet als ouder. Dat kan druk geven. Kinderen hebben geen perfecte ouder nodig, maar een ouder die er is, fouten herstelt en blijft proberen.",
        achter: [
          "Social media laten vooral perfecte plaatjes zien.",
          "Je wilt het beter doen dan je het zelf hebt meegemaakt.",
          "Je voelt je alleen staan in je zorgen.",
        ],
        situatie: "Na een lastige dag lig je in bed en denk je alleen aan wat er misging.",
        proberen: [
          "Noem elke avond één ding dat wel goed ging.",
          "Praat met andere ouders. Je bent niet de enige.",
          "Vraag hulp als het te zwaar wordt. Dat is sterk, niet zwak.",
        ],
        perLeeftijd: {
          klein: "Een rommelig huis en een kind dat zich veilig voelt, is goed genoeg.",
          tiener: "Je kind laat misschien niet zien dat je ertoe doet, maar dat doe je wel.",
          groot: "Je kind leert van hoe jij omgaat met je eigen fouten.",
        },
        reflectie: "Wat zou je tegen een vriend(in) zeggen die zich net zo voelt als jij nu?",
        opdracht:
          "Schrijf vanavond in je dagboek één ding dat vandaag goed ging tussen jou en je kind.",
      },
      {
        id: "zorgen-voor-jezelf",
        emoji: "🫖",
        title: "Zorgen voor jezelf",
        minutes: 4,
        speelt:
          "Als je zelf uitgeput bent, wordt geduld hebben heel moeilijk. Zorgen voor jezelf is geen luxe maar een voorwaarde om er voor je kind te kunnen zijn.",
        achter: [
          "Je zet jezelf altijd op de laatste plaats.",
          "Je voelt je schuldig als je tijd voor jezelf neemt.",
          "Er is weinig hulp om je heen.",
        ],
        situatie: "Je merkt dat je steeds sneller geïrriteerd bent en slecht slaapt.",
        proberen: [
          "Plan elke dag een klein moment voor jezelf, al is het vijf minuten.",
          "Vraag concreet om hulp: “Kun jij woensdag koken?”",
          "Doe een ademoefening als het even te veel is (bij Rust).",
          "Blijf je je somber, angstig of uitgeput voelen? Praat erover met je huisarts. Bel de Luisterlijn als je even iemand nodig hebt.",
        ],
        perLeeftijd: {
          klein: "Rust nemen als je kind slaapt is soms belangrijker dan opruimen.",
          tiener: "Tieners kunnen begrijpen dat jij ook even tijd nodig hebt. Zeg het gewoon.",
          groot: "Laat zien dat je goed voor jezelf zorgt. Dat leren ze van jou.",
        },
        reflectie: "Wat geeft jou energie? Wanneer heb je dat voor het laatst gedaan?",
        opdracht: "Plan deze week één moment alleen voor jezelf en zet het in je agenda.",
      },
      {
        id: "loslaten",
        emoji: "🪁",
        title: "Loslaten en vertrouwen",
        minutes: 5,
        speelt:
          "Opgroeien betekent dat je kind steeds meer zelf gaat doen. Dat kan voelen als verlies of als spannend. Vertrouwen geven helpt je kind om zelfvertrouwen te krijgen.",
        achter: [
          "Je bent bang dat er iets misgaat.",
          "Je mist de tijd dat je kind je meer nodig had.",
          "Je weet niet goed wat er speelt in hun leven.",
        ],
        situatie:
          "Je kind wil voor het eerst alleen met vrienden naar de stad. Je zegt bijna automatisch nee.",
        proberen: [
          "Vraag wat je kind al kan en wat het nodig heeft om het veilig te doen.",
          "Geef stap voor stap meer vrijheid.",
          "Spreek af hoe jullie contact houden.",
          "Vertel dat je kind altijd mag bellen als het misgaat, zonder preek.",
        ],
        perLeeftijd: {
          klein: "Laat je kind kleine dingen zelf doen, ook al gaat het langzamer.",
          tiener: "Geef vertrouwen en spreek duidelijk af wat er gebeurt als iets misgaat.",
          groot: "Wees een vangnet, geen regisseur.",
        },
        reflectie: "Wat vind jij het moeilijkst aan loslaten?",
        opdracht: "Geef je kind deze week één ding om zelf te regelen dat jij normaal doet.",
      },
    ],
  },
];

export const ALL_LESSONS: Lesson[] = TRACKS.flatMap((t) => t.lessons);
export const lessonById = (id: string) => ALL_LESSONS.find((l) => l.id === id) ?? null;
export const trackOfLesson = (id: string) =>
  TRACKS.find((t) => t.lessons.some((l) => l.id === id)) ?? null;

/** How a lesson is stored in guide_progress (only for the parent themselves). */
export const LESSON_PREFIX = "les:";
export const lessonKey = (id: string) => `${LESSON_PREFIX}${id}`;

/** The age tips that fit the parent's chosen age groups (all three when nothing is chosen). */
export function lessonAgeTips(
  lesson: Lesson,
  bands: readonly ChildBand[],
): { age: LessonAge; text: string }[] {
  const ages: LessonAge[] = bands.length
    ? (["klein", "tiener", "groot"] as const).filter((a) => bands.some((b) => ageOfBand(b) === a))
    : ["klein", "tiener", "groot"];
  return ages.map((age) => ({ age, text: lesson.perLeeftijd[age] }));
}

/** Done lessons per track, and the next lesson to do (the first not yet done in track order). */
export function trackProgress(track: Track, doneIds: ReadonlySet<string>) {
  const done = track.lessons.filter((l) => doneIds.has(l.id)).length;
  const next = track.lessons.find((l) => !doneIds.has(l.id)) ?? null;
  return { done, total: track.lessons.length, next };
}

/** The lesson to suggest on the home screen: continue in a started track, else the first track. */
export function nextLesson(doneIds: ReadonlySet<string>): { track: Track; lesson: Lesson } | null {
  const started = TRACKS.find((t) => {
    const p = trackProgress(t, doneIds);
    return p.done > 0 && p.next;
  });
  const track = started ?? TRACKS.find((t) => trackProgress(t, doneIds).next);
  if (!track) return null;
  return { track, lesson: trackProgress(track, doneIds).next! };
}

/** Lesson text read aloud (the 🔊 button), in the order of the screen. */
export function lessonSpeech(lesson: Lesson, bands: readonly ChildBand[]): string {
  return [
    lesson.title,
    "Wat speelt er?",
    lesson.speelt,
    "Wat kan erachter zitten?",
    ...lesson.achter,
    "Herkenbaar?",
    lesson.situatie,
    "Wat kun je proberen?",
    ...lesson.proberen,
    ...lessonAgeTips(lesson, bands).map((t) => `${LESSON_AGE_LABEL[t.age]}: ${t.text}`),
    "Om bij stil te staan.",
    lesson.reflectie,
    "Kleine opdracht voor thuis.",
    lesson.opdracht,
  ].join(" ");
}

/** Under which theme each practical guide (handleiding) is shown in the library. */
export const GUIDE_TRACK: Record<string, Track["id"]> = {
  "gesprek-beginnen": "verbinding",
  "coming-out": "verbinding",
  gepest: "emoties",
  "niet-naar-school": "emoties",
  schermtijd: "grenzen",
  codewoord: "grenzen",
};
