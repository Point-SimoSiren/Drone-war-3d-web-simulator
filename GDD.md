# Drone War 3D – pelisuunnitelma

Tämä dokumentti kuvaa nykyisen pelin tavoitteen, säännöt ja kentän rakenteen. Käynnistys- ja ylläpito-ohjeet löytyvät README-tiedostosta. [README.md](README.md)

## Pelin idea

**Abadan, Iran - Halukkaiden koalition operaatio** alkaa droonitiimin saavuttua tukikohtaan. Pelaajan avatessa lentoyhteyden ensimmäiset vihollisen maajoukot ovat jo lähestymässä. Vartiotornin ilmoitus kertoo suunnan, mutta tutkaa on seurattava myös ensimmäisen hyökkäyksen jälkeen.

## Pelikierros ja tavoite

1. **Tehtävänanto.** Pelaaja lukee vartiotornin tilannekuvan ja puolustustavoitteen. Simulaatio alkaa vasta pelaajan painaessa aloituspainiketta.
2. **Lähtö tukikohdasta.** Tukikohdalla on kolme kestopistettä. Hyökkääjälaskuri näyttää kaikki tehtävän 16 hyökkääjää, myös myöhemmin liikkeelle lähtevät.
3. **Puolustus.** Tankit ja sotilaat lähestyvät porttia porrastetusti. Osa vaunuista ylittää joen sillalla. Kauemmas ryhmittyneet reservit jäävät asemiinsa ja näkyvät tutkassa harmaina.
4. **Törmäys ja uusi drooni.** Pelaajan ja liittolaisen torjumat hyökkääjät vähentävät samaa laskuria. Korvaava pelaajadrooni lähtee tukikohdasta. Hyökkäys jatkuu paluuviiveen aikana.
5. **Ratkaisu.** Portin läpäissyt yksikkö vie yhden kestopisteen ja jää pihaan. Kolmas eri tunkeutuja ratkaisee tehtävän tappioksi. Kun viimeinen hyökkääjä on torjuttu ja pisteitä on jäljellä, vartiotorni ilmoittaa tukikohdan olevan jälleen hallinnassa.

**Tauko** pysäyttää simulaatioajan. **Uusi lento** palauttaa koko tehtävän, yksiköt ja laskurit alkutilaan. Tavallinen droonin menetys jatkaa samaa tehtävää.

## Kenttä ja reitit

| Alue | Tarkoitus |
| --- | --- |
| Tukikohta | Lähtö- ja paluupaikka. Pelaaja voi harjoitella ohjausta ilman vihollistulitusta tukikohdan suojavyöhykkeellä. |
| Ensimmäinen laakso | Lähimmät tankit näkyvät nopeasti. Avoin alue tekee katsesuunnasta, sivulennosta ja esteiden käytöstä tärkeitä. |
| Joki ja rantatie | Joki katkaisee matalan lähestymisen. Rantatie auttaa suunnistamaan ja erottaa lähtöalueita toisistaan. |
| Silta | Yhdistää joen rannat ja on yhden hyökkääjäryhmän kulkureitillä. Kansi, kaiteet ja tuet ovat osumapintoja. Avoimesta välistä voi lentää sillan ali. |
| Vuorijono ja sola | Vuoret katkaisevat näkölinjoja ja tarjoavat suojaa. Tie jatkuu sillalta solaan, jonka kautta pääsee laaksoon lentämättä vuorenhuipun yli. |
| Vuorijonon takainen laakso | Laaksossa odottaa 12 reservitankkia. Maapartioita ja vihollisdrooneja on myös kauempana tukikohdasta. |

Lennettävä alue on noin 784 × 882 pelimetriä. Maasto jatkuu tämän alueen ulkopuolelle, jotta näkymän horisontti näyttää yhtenäiseltä.

## Yksiköt

| Yksikkö | Määrä | Käyttäytyminen |
| --- | --- | --- |
| Tankki | 36 | Hyökkääjät etenevät määrättyjä reittejä, reservi odottaa asemissa. Torni ja piippu suuntautuvat pelaajaa kohti, kun tämä tulee kantamalle. Räjähdys sinkoaa tornin ja joskus yhden tai molemmat telaketjut. Runko ja irronneet osat jäävät esteiksi. |
| Miehistön jäsen | 8 | Etenee portille tai odottaa reservissä, kääntyy droonia kohti ja ampuu kolmen laukauksen sarjoja. Törmäyksessä kukistettu jäsen poistuu kentältä. |
| Vihollisdrooni | 4 | Partioi ilmassa. Lähestyvä pelaaja saa sen suuntautumaan ja ampumaan kohti omaa drooniaan. Törmäys poistaa vihollisdroonin kentältä. |
| Liittolaisdrooni | Enintään yksi kerrallaan | Drooni saapuu pelaajan lähestyessä tankkialuetta ja valitsee näkyvän lähitankin. Jos pelaaja tähtää samaan tankkiin, drooni odottaa ennen iskua. Pelaaja voi törmätä myös liittolaisdrooniin. |

Tehtävän ratkaisevat hyökkäykseen määrätyt tankit ja sotilaat. Vihollisdroonit häiritsevät puolustajaa ilmasta. Reservin tuhoaminen on vapaaehtoista.

Vaunujen ulkoasun esikuvana on T-72M1. Matalan, pyöristetyn tornin, viiston keulan ja pitkän tykinputken erottaa jo sivusiluetista. Ylhäältä näkyvät myös kaksi kattoluukkua, moottorikannen säleiköt ja perätynnyrit. [Parolan museovaunu](https://commons.wikimedia.org/wiki/File:T72_Parola_Finland_1.jpg)

Miehistön tunnistaa ilmasta kypärän, repun ja kahdella kädellä kannetun kiväärin siluetista. Läheltä näkyvät maastokuvio, liivin taskut ja suojalasit, joita osa partiosta pitää kypärällä. Kävellessä polvet taipuvat ja saappaat nousevat vuorotellen maastosta.

## Taistelu ja tasapaino

- **Pelaajan osuma.** FPV-drooni tekee iskun törmäämällä kohteeseen. Ensimmäinen osuma matkan varrella ratkaisee, osuuko drooni ympäristöön, hylkyyn vai toimivaan viholliseen.
- **Sotilaan lähiosuma.** Pelaajan törmäyspisteestä enintään kolmen pelimetrin päässä olevat sotilaat kukistuvat kummassakin tehtävässä. Toisessa tehtävässä sotilaan kukistamisesta tulee muistutus tankkitavoitteesta. Vain pelaajan tuhoamat tankit kerryttävät viiden vaunun laskuria.
- **Vihollisen laukaus.** Tulitus vaatii kantaman ja avoimen näkölinjan. Laukaus saa hajontaa ja lentää rajallisen matkan. Pelaaja voi väistää sitä, ja ensimmäinen tiellä oleva kiinteä pinta pysäyttää sen.
- **Tulituksen rytmi.** Miehistö ampuu lyhyitä kolmen laukauksen sarjoja. Tankit ja vihollisdroonit ampuvat yksittäisiä laukauksia. Vihollisten tulenavausten välissä on yhteinen viive, joka vähentää kaikkien yksiköiden ampumista samaan aikaan.
- **Vauriot.** Pelaajan rungossa on kolme kuntopistettä. Osuma vie yhden pisteen ja lyhyt osumasuoja estää peräkkäisiä laukauksia kuluttamasta runkoa samassa hetkessä. Ympäristötörmäys tuhoaa droonin heti.
- **Paluurytmi.** Droonin menetyksen jälkeen pelaaja näkee osuman ja palaa tukikohtaan 2,7 sekunnin kuluttua täydellä rungolla. Paluu säilyttää tehtävän etenemisen ja tyhjentää ilmassa olleet laukaukset.

Säädöt tukevat väistettävää arcade-tulitusta. Miehistö luo lähialueella tiheän mutta lyhyen uhan, tankit vaikuttavat kauempaa ja ilmassa liikkuvia drooneja vastaan pitää huomioida myös korkeus. [Laukausasetukset](game.js)

## Palaute ja visuaalinen tyyli

| Palaute | Mitä pelaaja voi päätellä |
| --- | --- |
| Kompassi ja telemetria | Katsesuunta, lentoaika, hetkellinen nopeus, korkeus lähimmästä alapuolisesta pinnasta ja rungon kunto |
| Tutka | Hyökkäävät tankit ovat vaaleanoransseja neliöitä, miehistö punertavia pisteitä, vihollisdroonit punertavia vinoneliöitä ja liittolainen vihreä ympyrä. Harmaa merkki tarkoittaa reserviä. Reunanuoli osoittaa lähimpään kantaman ulkopuoliseen hyökkääjään. |
| Tähtäin ja kohdealuemerkki | Lukittuva tähtäin vahvistaa suoran näkölinjan tankkiin. Kohdealuemerkki ohjaa lähemmäs seuraavaa kohdetta, kun suunta mahtuu näkökenttään. |
| Lyhyet keltaiset luotiviivat | Laukauksen suunta ja ohitus näkyvät ilman suurta hehkua, joka peittäisi kohteen tai ympäristön. |
| Osuma- ja tuhoutumisilmoitus | Rungon pienenevä lukema ja lyhyt värikorostus kertovat osumasta. Räjähdys ja paluuilmoitus näyttävät, milloin drooni menetettiin. |

Maasto ja yksiköt ovat kulmikkaita ja värimaailma on hiekan, kiven ja tummanvihreän sävyinen. Sinivihreä joki, vaalea tieviiva ja eriväriset tutkakohteet helpottavat hahmottamista vauhdissa. Äänet ovat selaimessa luotuja ja oletuksena pois päältä. Käytössä ovat roottoriääni, lyhyet laukausäänet ja etäisyyden mukaan vaimeneva räjähdysääni.

## Pelilliset tarkistukset

- Pelaaja löytää lähitankin tutkasta ja pääsee vuorijonon taakse joko solan kautta tai nousemalla.
- Silta toimii tankin reittinä, ja drooni voi lentää avoimesta välistä tai törmätä rakenteisiin.
- Miehistön kolmen laukauksen sarjat erottuvat. Laukauksen voi väistää tai pysäyttää kiinteään esteeseen.
- Hyökkääjän tuhoaminen vähentää hyökkääjälaskuria. Törmäys miehistöön tai vihollisdrooniin poistaa kyseisen yksikön.
- Droonin menetys palauttaa pelaajan tukikohtaan ja säilyttää saavutetun etenemisen. Tukikohdan vauriot säilyvät myös droonin vaihtuessa.

## Toinen ja kolmas tehtävä

Onnistuneen puolustuksen jälkeen esikunta käskee droonitiimiä tuhoamaan alueelle jääneet tankit. Kenttä ja hylyt säilyvät. Jos taistelukelpoisia vaunuja on alle viisi, puuttuvat vaunut saapuvat täydennyksenä. Tutka osoittaa jäljellä olevat tankit, ja pelaajan omien tankkituhoamisten laskuri alkaa nollasta.

Viides pelaajan itse tuhoama tankki käynnistää radioviestin vihollisen vetäytymisestä. Keskeytysilmoituksesta voi avata kolmannen tehtävänannon.

Kolmannessa tehtävässä aseeton tiedusteludrooni etsii komentokeskuksen ja ammusvaraston vuorten takaa, kauempaa kuin aiemmat kohteet. Tutka ohjaa etsintäalueelle. Pelaaja tunnistaa rakennukset pitämällä ne vuorollaan tähtäimessä lähietäisyydeltä ja esteettömässä näköyhteydessä. Kun omat joukot saavat molempien kohteiden sijainnin, ohjus osuu ammusvarastoon ja ketjuräjähdys tuhoaa myös komentokeskuksen. Esikunnan radioviesti päättää Abadanin tehtävät.
