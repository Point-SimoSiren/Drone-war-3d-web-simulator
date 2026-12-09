# Drone War 3D – pelisuunnitelma

Tämä dokumentti kuvaa nykyisen pelin tavoitteen, säännöt ja kentän rakenteen. Käynnistys- ja ylläpito-ohjeet löytyvät README-tiedostosta. [README.md](README.md)

## Pelin idea

**Abadan, Iran - Halukkaiden koalition operaatio** on kuvitteellinen yhden pelaajan FPV-kenttä. Pelaaja lentää matalalla maaston suojassa, paikantaa liikkuvia tankkeja ja käyttää droonia törmäysiskuihin. Joki, silta ja vuorijono luovat reittivalintoja, kun taas vihollistulitus tekee avoimen alueen ylittämisestä riskin.

Pelin tuntuma perustuu kolmeen toistuvaan päätökseen. Pelaaja valitsee lähestymissuunnan, säätää korkeutta esteiden ja tulituksen mukaan ja päättää, milloin suuntaa suoraan kohti kohdetta.

## Pelikierros ja tavoite

1. **Lähtö tukikohdasta.** Pelaaja aloittaa ehjällä droonilla ja näkee ilmansuunnan, lentoajan, nopeuden, korkeuden, rungon kunnon ja jäljellä olevien tankkien määrän.
2. **Kohteen haku.** Tutkasta näkee lähialueen yksiköt. Kaukainen suuntanuoli ja näkökenttään osuva kohdealuemerkki auttavat löytämään seuraavan tankin.
3. **Lähestyminen.** Pelaaja voi nousta esteen yli, lentää solan kautta tai käyttää maastoa ja rakennuksia tulisuojana.
4. **Törmäys ja uusi drooni.** Onnistunut törmäys tuhoaa kohteen ja pelaajan droonin. Törmäys ympäristöön tai viimeinen runko-osuma johtaa samanlaiseen paluuseen tukikohtaan. Tuhotut viholliset pysyvät poissa paluun jälkeen.
5. **Tehtävän päätös.** Tehtävä päättyy, kun kaikki 12 tankkia on tuhottu. Viimeisen tankin räjähdys jää hetkeksi näkyviin ennen tulosruutua, joka kertoo pelaajan omat tankkiosumat.

**Tauko** pysäyttää simulaatioajan. **Uusi lento** palauttaa koko tehtävän, yksiköt ja laskurit alkutilaan. Tavallinen droonin menetys jatkaa samaa tehtävää.

## Kenttä ja reitit

| Alue | Tarkoitus |
| --- | --- |
| Tukikohta | Lähtö- ja paluupaikka. Pelaaja voi harjoitella ohjausta ilman vihollistulitusta tukikohdan suojavyöhykkeellä. |
| Ensimmäinen laakso | Lähimmät tankit näkyvät nopeasti. Avoin alue tekee katsesuunnasta, sivulennosta ja esteiden käytöstä tärkeitä. |
| Joki ja rantatie | Joki katkaisee matalan lähestymisen. Rantatie auttaa suunnistamaan ja toimii yhden tankin partioreittinä. |
| Silta | Yhdistää joen rannat ja kuuluu yhden tankin partioreittiin. Kansi, kaiteet ja tuet ovat osumapintoja. Avoimesta välistä voi lentää sillan ali. |
| Vuorijono ja sola | Vuoret katkaisevat näkölinjoja ja tarjoavat suojaa. Tie jatkuu sillalta solaan, jonka kautta pääsee laaksoon lentämättä vuorenhuipun yli. |
| Vuorijonon takainen laakso | Neljä tankkia pakottaa etsimään kohteita myös ensimmäisen alueen ulkopuolelta. Maapartioita ja vihollisdrooneja on myös kauempana tukikohdasta. |

Lennettävä alue on noin 784 × 882 pelimetriä. Maasto jatkuu tämän alueen ulkopuolelle, jotta näkymän horisontti näyttää yhtenäiseltä.

## Yksiköt

| Yksikkö | Määrä | Käyttäytyminen |
| --- | --- | --- |
| Tankki | 12 | Kiertää määrättyä reittiä. Torni ja piippu suuntautuvat pelaajaa kohti, kun tämä tulee kantamalle. Räjähdys sinkoaa tornin ja joskus yhden tai molemmat telaketjut. Runko ja irronneet osat jäävät esteiksi. |
| Miehistön jäsen | 8 | Kävelee lyhyttä partioreittiä, kääntyy droonia kohti ja ampuu kolmen laukauksen sarjoja. Törmäyksessä kukistettu jäsen poistuu kentältä. |
| Vihollisdrooni | 4 | Partioi ilmassa. Lähestyvä pelaaja saa sen suuntautumaan ja ampumaan kohti omaa drooniaan. Törmäys poistaa vihollisdroonin kentältä. |
| Liittolaisdrooni | Enintään yksi kerrallaan | Aktivoituu, kun pelaaja lähestyy tankkialuetta. Se valitsee näkyvän lähitankin, suosii pelaajan katselusuuntaa ja pyrkii tuhoamaan kohteen. Pelaaja voi törmätä myös liittolaisdrooniin. |

Tankit ovat tehtävän etenemisen kannalta olennaiset kohteet. Miehistö ja vihollisdroonit muuttavat reitin riskejä ja tarjoavat pelaajalle vaihtoehdon poistaa tulittava uhka ennen tankin lähestymistä.

Vaunujen ulkoasun esikuvana on T-72M1. Matalan, pyöristetyn tornin, viiston keulan ja pitkän tykinputken erottaa jo sivusiluetista. Ylhäältä näkyvät myös kaksi kattoluukkua, moottorikannen säleiköt ja perätynnyrit. [Parolan museovaunu](https://commons.wikimedia.org/wiki/File:T72_Parola_Finland_1.jpg)

Miehistön tunnistaa ilmasta kypärän, repun ja kahdella kädellä kannetun kiväärin siluetista. Läheltä näkyvät maastokuvio, liivin taskut ja suojalasit, joita osa partiosta pitää kypärällä. Kävellessä polvet taipuvat ja saappaat nousevat vuorotellen maastosta.

## Taistelu ja tasapaino

- **Pelaajan osuma.** FPV-drooni tekee iskun törmäämällä kohteeseen. Ensimmäinen osuma matkan varrella ratkaisee, osuuko drooni ympäristöön, hylkyyn vai toimivaan viholliseen.
- **Vihollisen laukaus.** Tulitus vaatii kantaman ja avoimen näkölinjan. Laukaus saa hajontaa ja lentää rajallisen matkan. Pelaaja voi väistää sitä, ja ensimmäinen tiellä oleva kiinteä pinta pysäyttää sen.
- **Tulituksen rytmi.** Miehistö ampuu lyhyitä kolmen laukauksen sarjoja. Tankit ja vihollisdroonit ampuvat yksittäisiä laukauksia. Vihollisten tulenavausten välissä on yhteinen viive, joka vähentää kaikkien yksiköiden ampumista samaan aikaan.
- **Vauriot.** Pelaajan rungossa on kolme kuntopistettä. Osuma vie yhden pisteen ja lyhyt osumasuoja estää peräkkäisiä laukauksia kuluttamasta runkoa samassa hetkessä. Ympäristötörmäys tuhoaa droonin heti.
- **Paluurytmi.** Droonin menetyksen jälkeen pelaaja näkee osuman ja palaa tukikohtaan 2,7 sekunnin kuluttua täydellä rungolla. Paluu säilyttää tehtävän etenemisen ja tyhjentää ilmassa olleet laukaukset.

Säädöt tukevat väistettävää arcade-tulitusta. Miehistö luo lähialueella tiheän mutta lyhyen uhan, tankit vaikuttavat kauempaa ja ilmassa liikkuvia drooneja vastaan pitää huomioida myös korkeus. [Laukausasetukset](game.js)

## Palaute ja visuaalinen tyyli

| Palaute | Mitä pelaaja voi päätellä |
| --- | --- |
| Kompassi ja telemetria | Katsesuunta, lentoaika, hetkellinen nopeus, korkeus lähimmästä alapuolisesta pinnasta ja rungon kunto |
| Tutka | Tankit ovat vaaleanoransseja neliöitä, miehistö punertavia pisteitä, vihollisdroonit punertavia vinoneliöitä ja liittolainen vihreä ympyrä. Reunanuoli osoittaa lähimpään kaukaiseen tankkiin. |
| Tähtäin ja kohdealuemerkki | Lukittuva tähtäin vahvistaa suoran näkölinjan tankkiin. Kohdealuemerkki ohjaa lähemmäs seuraavaa kohdetta, kun suunta mahtuu näkökenttään. |
| Lyhyet keltaiset luotiviivat | Laukauksen suunta ja ohitus näkyvät ilman suurta hehkua, joka peittäisi kohteen tai ympäristön. |
| Osuma- ja tuhoutumisilmoitus | Rungon pienenevä lukema ja lyhyt värikorostus kertovat osumasta. Räjähdys ja paluuilmoitus näyttävät, milloin drooni menetettiin. |

Maasto ja yksiköt ovat kulmikkaita ja värimaailma on hiekan, kiven ja tummanvihreän sävyinen. Sinivihreä joki, vaalea tieviiva ja eriväriset tutkakohteet helpottavat hahmottamista vauhdissa. Äänet ovat selaimessa luotuja ja oletuksena pois päältä. Käytössä ovat roottoriääni, lyhyet laukausäänet ja etäisyyden mukaan vaimeneva räjähdysääni.

## Pelilliset tarkistukset

- Pelaaja löytää lähitankin tutkasta ja pääsee vuorijonon taakse joko solan kautta tai nousemalla.
- Silta toimii tankin reittinä, ja drooni voi lentää avoimesta välistä tai törmätä rakenteisiin.
- Miehistön kolmen laukauksen sarjat erottuvat. Laukauksen voi väistää tai pysäyttää kiinteään esteeseen.
- Pelaajan tankkiosuma vähentää tankkilaskuria. Törmäys miehistöön tai vihollisdrooniin poistaa kyseisen yksikön.
- Droonin menetys palauttaa pelaajan tukikohtaan ja säilyttää saavutetun etenemisen. Tehtävä päättyy vasta viimeisen tankin tuhouduttua.
