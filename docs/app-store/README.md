# CeritaProject in de Apple App Store

Alles wat je in **App Store Connect** invult, op één plek. De app zelf wordt gebouwd en naar
TestFlight gestuurd door Codemagic (zie `apple/README.md`).

**In deze map:**
- `screenshots/`: 8 screenshots van 1320 × 2868 (iPhone 6,9 inch). Upload ze bij
  *iPhone-weergave 6,9 inch*; Apple maakt daar zelf de kleinere formaten van. De app is alleen voor iPhone, dus iPad-screenshots zijn niet nodig.
- `header-3840x1646.png`: de header-foto bovenaan de productpagina (21:9, PNG; Riti en de tekst staan binnen het veilige middenstuk van 1646 × 661)
- `zoekresultaten-3840x2560.png`: de foto voor de zoekresultaten (3:2, PNG)
- App-icoon: `apple/icon-1024.png` (zit al in de app; App Store Connect haalt hem uit de build)

---

## 1. Nieuwe app aanmaken

App Store Connect → **Apps** → **+** → **Nieuwe app**

| Veld | Wat je invult |
|---|---|
| Platform | **iOS** |
| Naam (max. 30 tekens) | **CeritaProject** |
| Hoofdtaal | **Nederlands** |
| Bundel-ID | **com.ceritaproject.mijnapp** |
| SKU | **ceritaproject-ios** (alleen voor jezelf, mag alles zijn) |
| Gebruikerstoegang | Volledige toegang |

---

## 2. App-informatie

| Veld | Wat je invult |
|---|---|
| Subtitel (max. 30 tekens) | **Veilige plek voor jongeren** *(26 tekens)* |
| Primaire categorie | **Sociale netwerken** |
| Secundaire categorie | **Gezondheid en fitness** |
| Privacybeleid-URL | https://app.ceritaproject.nl/privacy |
| Inhoudsrechten | "Nee, bevat geen inhoud van derden waar ik geen rechten op heb" *(verhalen zijn met toestemming ingestuurd)* |

---

## 3. Versie 1.0 – productpagina

**Promotietekst (max. 170 tekens)** *(kun je later altijd veranderen zonder nieuwe keuring)*

> Lees echte verhalen van leeftijdsgenoten, klets in je eigen leeftijdsgroep en zorg goed voor jezelf. Gratis, zonder advertenties.

**Beschrijving (max. 4000 tekens):** dezelfde tekst als bij Google Play, zie
`docs/play-store/README.md` → *3. Volledige beschrijving*.

**Trefwoorden (max. 100 tekens, met komma's, zonder spaties)**

```
verhalen,jongeren,mentaal,dagboek,stemming,coach,chat,vrienden,welzijn,steun,pesten,angst,zelfzorg
```
*(98 tekens. "CeritaProject" hoeft er niet in: de naam telt al mee.)*

| Veld | Wat je invult |
|---|---|
| Ondersteunings-URL | https://app.ceritaproject.nl/contact-ons |
| Marketing-URL | https://ceritaproject.nl |
| Copyright | **2026 CeritaProject** |
| Versie | **1.0.0** |

---

## 4. Leeftijdsclassificatie

Apple heeft de leeftijden 4+, 9+, 13+, 16+ en 18+. Beantwoord de vragen eerlijk; dit zijn de belangrijkste:

| Vraag | Antwoord |
|---|---|
| Geweld, seks, naakt, grof taalgebruik, drugs, alcohol, gokken | **Geen** |
| Volwassen of suggestieve thema's | **Zelden/mild** *(verhalen kunnen gaan over pesten, angst of verlies, zonder heftige beschrijvingen)* |
| Medische of behandelinformatie | **Zelden/mild** *(tips over je goed voelen en verwijzingen naar 113 en de huisarts; geen diagnoses)* |
| Door gebruikers gemaakte inhoud | **Ja** |
| Berichten en chat tussen gebruikers | **Ja** |
| Onbeperkte toegang tot internet / webbrowser | **Nee** *(de app opent alleen CeritaProject zelf)* |
| Ouderlijk toezicht / leeftijdscontrole in de app | **Ja**: bij het aanmelden vragen we de geboortedatum, jonger dan 13 kan geen account maken, en leeftijdsgroepen zijn gescheiden |
| Is de app voor kinderen gemaakt (Kids-categorie)? | **Nee** |

De uitkomst hoort **13+** te zijn. Komt er iets anders uit, kies dan bij *Hogere leeftijd kiezen* **13+**.

---

## 5. App-privacy (het privacylabel)

**Volgt de app gebruikers (tracking)?** **Nee.** Er zijn geen advertenties en geen advertentie-ID.

Bij alles hieronder: **gekoppeld aan de gebruiker: Ja**, **gebruikt voor tracking: Nee**,
doel: **App-functionaliteit**.

| Soort (zoals Apple het noemt) | Waarom |
|---|---|
| **Contactgegevens → Naam** | profielnaam |
| **Contactgegevens → E-mailadres** | inloggen, accountmails |
| **Contactgegevens → Fysiek adres** | alleen bij een bestelling in de shop |
| **Gezondheid en fitness → Gezondheid** | stemmingen en veiligheidsplan |
| **Aankopen → Aankoopgeschiedenis** | bestellingen in de shop |
| **Gebruikersinhoud → Foto's of video's** | profielfoto, foto's in berichten |
| **Gebruikersinhoud → Audiogegevens** | spraakberichten |
| **Gebruikersinhoud → Overige gebruikersinhoud** | verhalen, dagboek, groepsberichten |
| **Identificatiegegevens → Gebruikers-ID** | account-ID |
| **Gebruiksgegevens → Productinteractie** | diertje, spelletjes, badges |
| **Gevoelige informatie** | **Nee** *(geboortedatum telt bij Apple niet als gevoelig)* |

**Niet aanvinken:** locatie, contacten, browsegeschiedenis, zoekgeschiedenis, diagnostiek/crashgegevens,
financiële info (betalen gaat via Stripe; die gegevens komen niet bij ons), advertentiegegevens.

---

## 6. Gegevens voor de keuring (App Review)

**Inlog vereist: Ja.** Maak in de app een testaccount, bijvoorbeeld *appletest@…*, met een
geboortedatum van **18+**. Geef het een gebruikersnaam, zet het in een groep en zorg dat er een paar
berichten in staan, zodat Apple iets ziet. Vul e-mailadres en wachtwoord in.

**Contactgegevens:** je eigen naam, telefoonnummer en ceritaproject@outlook.com.

**Opmerkingen voor de keuring** *(in het Engels; de keurders lezen meestal Engels)*:

> CeritaProject is a safe community for young people aged 13–27 in the Netherlands (Dutch only).
> Members are placed in separate age groups (13–15, 16–25, 26–27) based on the date of birth they
> confirm at sign-up; under-13s cannot create an account.
>
> Safety for user-generated content (Guideline 1.2): messages and posts have a report button; members can block other members in a private chat; offensive words are filtered
> automatically; moderators review reports in the admin inbox; contact: ceritaproject@outlook.com.
>
> Native features: push notifications through APNs, voice memos and calls (microphone/camera only
> when the user starts them).
>
> Account deletion: Profiel (bottom of the page) → delete account (also https://app.ceritaproject.nl/account-verwijderen).
> The shop only sells physical products (merch) through Stripe; there are no digital purchases.
> The app is not a medical device and points to Dutch helplines (113, 112) for urgent help.

**Versleuteling (Export compliance):** al ingevuld in de app (`ITSAppUsesNonExemptEncryption = NO`,
alleen https). Apple vraagt er dan niet meer naar.

---

## 7. Volgorde van de stappen

1. ✅ Apple Developer-account en de vier geheimen in Codemagic (zie `apple/README.md`)
2. ✅ App gebouwd en naar TestFlight gestuurd via Codemagic, met pushmeldingen
3. Nieuwe build maken in Codemagic (**Start new build**): daar zitten nu ook de toestemmingsteksten
   voor microfoon, camera en foto's in. Zonder die teksten sluit iOS de app zodra iemand een
   spraakbericht opneemt, en keurt Apple hem af.
4. Testen via **TestFlight** op je eigen iPhone: inloggen, een spraakbericht, een foto, een melding
5. Punten 1 t/m 6 hierboven invullen in App Store Connect
6. Bij de versie de nieuwe **build** kiezen → **Toevoegen voor keuring** → **Verzenden**
7. Apple keurt meestal binnen 1 à 2 dagen. Krijg je een afwijzing, stuur me de tekst, dan los ik het op 🎉
