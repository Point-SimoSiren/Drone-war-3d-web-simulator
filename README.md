# Drone War 3D

Drone War 3D on suomeksi ja englanniksi pelattava yhden pelaajan FPV-selainpeli. Kolme ensimmäistä tehtävää sijoittuvat kuvitteelliseen Abadaniin. Kampanja jatkuu Vuoristosalmessa ja Minabissa. Kahdessa viimeisessä tehtävässä droonijoukkue lentää huoltolentoja ja ilmavartiota kuvitteellisella tehdasalueella Kramatorskin ulkopuolella.

## Käynnistys

1. Avaa [index.html](index.html) WebGL:ää tukevassa selaimessa.
2. Katso esittely tai ohita se valitsemalla **Skip intro** tai painamalla `Esc`. Esittelyn äänet saa päälle oikeasta alakulmasta.
3. Valitse **English** tai **Finnish**. Jos laitteen asetuksissa on valittu vähennetty liike, peli avautuu suoraan kielivalintaan.
4. Jatka tervehdyksestä tehtävänantoon ja aloita lento. Voit kytkeä peliäänet päälle työkalupalkista.

Peli toimii staattisena sivuna. Maasto, 3D-mallit, efektit ja äänet muodostetaan selaimessa, joten käynnistys ei vaadi käännösvaihetta, npm-asennusta tai ulkoisia aineistoja.

Jos haluat ajaa pelin paikallisen HTTP-palvelimen kautta, suorita projektikansiossa seuraava komento. Se edellyttää Python 3:a.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Avaa pelisivu selaimessa. [Peli osoitteessa 127.0.0.1:8000](http://127.0.0.1:8000/)

### Jatkaminen sivun lataamisen jälkeen

Peli tallentaa avatun tehtävän selaimen `localStorage`-tallennustilaan. Sivun uudelleenlatauksen jälkeen voit valita minkä tahansa avatun tehtävän ja aloittaa sen alusta. Työkalupalkin **Valitse tehtävä** avaa saman valinnan myös pelin aikana. Jos avaat valinnan lennon aikana ja palaat siitä takaisin, lento jää tauolle. **Aloita peli alusta** ja **Uusi lento** palauttavat ensimmäiseen tehtävään säilyttäen avatun etenemisen.

## Ohjaimet

| Toiminto | Näppäimistö ja hiiri | Kosketusnäyttö |
| --- | --- | --- |
| Lennä | `W` ja `S` eteen ja taakse, `A` ja `D` sivuille | Vasen lentosauva |
| Katso | Liikuta hiirtä tai käytä nuolinäppäimiä | Pyyhkäise lentonäkymän oikealla puolella |
| Nouse ja laskeudu | `Välilyönti` ja `Shift` | `↑` ja `↓` |
| Laukaise haulikko Minabissa tai ilmavartiossa | `F` tai hiiren vasen painike osoittimen ollessa lukittuna | **AMMU** |
| Pudota syvyyspommi tai tarvikepaketti | `F` tai hiiren vasen painike osoittimen ollessa lukittuna | **PUDOTA** |
| Tauko | `Esc` tai `P` | Taukopainike |
| Aloita peli alusta | **Uusi lento** työkalupalkissa | **Uusi lento** työkalupalkissa |

Jos selain ei lukitse osoitinta lentonäkymään, käännä kameraa vetämällä hiiren vasen painike pohjassa tai käytä nuolinäppäimiä. Voit jatkaa keskeytettyä lentoa valitsemalla **Jatka lentoa**.

## Pelaaminen

| Tehtävä | Tavoite |
| --- | --- |
| **1. Tukikohdan puolustus** | Torju kymmenen hyökkäävää tankkia ja kolme sotilasta. Jokainen portin läpäisevä yksikkö kuluttaa yhden pisteen tukikohdan kolmesta pisteestä ja kuuluu edelleen tavoitteeseen. |
| **2. Alueelle jääneet tankit** | Tuhoa alueelle jääneitä tankkeja ja seuraa esikunnan ilmoituksia. |
| **3. Tiedustelu vuorten takana** | Seuraa tutkaa aseettomalla tiedusteludroonilla pohjoisen harjanteen yli laaksoon. Varo komentokeskuksen vartijoita ja tunnista komentokeskus sekä ammusvarasto pitämällä kumpikin vuorollaan hetken tähtäimen keskellä. Ohjusisku ja ketjuräjähdys päättävät Abadanin tehtävät. |
| **4. Salmen avaus** | Nouse rannalta kuorma-auton vierestä ja seuraa parven mukana tutkan reittimerkkejä mutkan ympäri. Väistä sotalaivan tulitusta ja osu laivaan. Kun koko parvi on osunut ja laiva uponnut, kaksi öljytankkeria jatkaa matkaa salmen läpi. |
| **5. Minabin tori** | Lennä kaakkoiskortteleista torille. Ensimmäisen osuman jälkeen valkoasuinen komentaja linkuttaa korkeaan varastoon. Kun välianimaatio päättyy, lennä lastausovesta sisään ja etsi hänet. Tehtävä päättyy varastossa vahvistettuun osumaan. Ulkona viisi sekuntia yhtäjaksoisesti yli seitsemän pelimetrin korkeudessa laukaisee kattovartijan puhelun. |
| **6. Sukellusvene avomerellä** | Lennä vartioidun salmen läpi avomerelle. Etsi vedenpinnan alta himmeä siluetti omin silmin ja pudota syvyyspommi F-näppäimellä tai PUDOTA-painikkeella. Osuma nostaa vesipatsaan ja pakottaa sukellusveneen pintaan. |
| **7. Sukellusveneen takaa-ajo** | Väistä vihollisdrooneja, seuraa pintaan noussutta sukellusvenettä ja törmää siihen räjähtävällä droonilla. Osuma räjäyttää veneen torpedot. |
| **8. Tehtaan takana** | Chinook tuo yhdeksän vapaaehtoista tehtaan taakse. Vie tarvikepaketti kolmeen kansainvälisen divisioonan vastaanottopisteeseen ristitulessa. Hae uusi paketti palaamalla alle seitsemän metrin korkeuteen tehtaan lastauspisteelle. Tuhoutuneen droonin tilalle saat uuden. |
| **9. Tehtaan ilmavartio** | Torju vihollisdrooneja haulikolla. Ilmassa on enintään kolme vihollisdroonia kerrallaan. Kahdeksan pudotuksen jälkeen voit jatkaa tai päättää lennon laskeutumalla lastauspisteelle alle kolmen metrin korkeuteen. |

Kahdessa ensimmäisessä tehtävässä droonin osuma kahden pelimetrin päähän tankin rungosta riittää tuhoamaan tankin. Tukikohdan puolustuksessa sotilas kaatuu neljän pelimetrin säteellä osumasta tai viiden pelimetrin säteellä tuhoutuvasta tankista.

**Seuraava tehtävänanto** avaa seuraavan tehtävän. Abadanissa saman pelikerran tankkihylyt ja puolustustehtävässä kaatuneet sotilaat jäävät maastoon. Vuoristosalmi ja Minab ovat omia kenttiään.

Vuoristosalmen loppunäkymässä on tiedot vapaaehtoisesta MobilePay-tuesta pelin kehittämiseen.

- **Seuraa tutkaa.** Vaaleanoranssi neliö on viholliskohde, punertava piste on miehistön jäsen, punertava vinoneliö on vihollisdrooni ja vihreä ympyrä on liittolainen tai salmen reittimerkki. Harmaa maayksikkö on reserviä. Reunanuoli ohjaa tehtävän kohteeseen tai seuraavalle reittimerkille. Tunnistetut rakennukset ja öljytankkerit näkyvät vaaleansinisinä neliöinä.
- **Hyödynnä maastoa.** Joen yli kulkee silta ja sen takana tie johtaa vuoristosolan kautta seuraavaan laaksoon. Rakennukset, sillan rakenteet ja rinteet pysäyttävät vihollisen laukaukset.
- **Seuraa rungon kuntoa.** Drooni kestää kaksi osumaa. Kolmas osuma tai törmäys tuhoaa sen. Uusi drooni ilmestyy 2,7 sekunnin kuluttua tehtävän lähtöpaikalle.
- **Iske törmäämällä kahdessa ensimmäisessä tehtävässä.** Tankin piippu osoittaa levossa eteenpäin. Tornin kääntyminen kohti droonia ennakoi tulitusta. Avuksi voi tulla yksi liittolaisdrooni kerrallaan. Se antaa sinulle etusijan, kun tähtäät samaan lähitankkiin.

## Tiedostot ja vastuut

| Tiedosto | Vastuu |
| --- | --- |
| [index.html](index.html) | Pelisivu, WebGL-canvas, HUD, tutka, painikkeet ja skriptien latausjärjestys |
| [style.css](style.css) | Ulkoasu, HUDin kerrokset, pienet näytöt ja kosketusohjainten asettelu |
| [levels/abadan.js](levels/abadan.js) | Lentorajat, pinnanmuodot, silta, tukikohta, tiedustelukohteet ja iskun kuvakulma |
| [levels/strait.js](levels/strait.js) | Erillisen merikentän maasto, rannan lähtöpaikka, parvi ja alusten lähtöpaikat |
| [levels/minab.js](levels/minab.js) | Minabin korttelit, lähtökatu, havaintoraja, torikojut ja siviilien pakoreitit |
| [levels/kramatorsk.js](levels/kramatorsk.js) | Tehdasalueen juoksuhaudat, maahanlaskualue ja tarvikkeiden vastaanottopisteet |
| [missions/](missions/) | Tehtäväkortit, tehtävänannot, yksiköiden alkuasetelmat ja tavoitteen päättymissäännöt |
| [campaign/progress.js](campaign/progress.js) | Tehtäväjärjestys, siirtymäehdot ja tallennus selaimeen |
| [gameplay/modes/](gameplay/modes/) | Tehtävien käynnistys, toiminta lennon aikana ja tehtäväkohtaiset HUD-laskurit |
| [gameplay/](gameplay/) | Yksiköiden reitit, vihollistulitus, laukaukset ja osumat |
| [rendering/worlds/](rendering/worlds/) | Kenttäkohtainen geometria, kuten jokiuoma, alukset ja Minabin rakennukset |
| [rendering/models/](rendering/models/) | Yhteiset 3D-mallit tankille, miehistölle ja droonille |
| [rendering/renderer.js](rendering/renderer.js) | WebGL-puskurit, piirtojärjestys, maailman osumatestit ja HUD-projektio |
| [ui/](ui/) ja [audio/](audio/) | Aloitusnäkymä, lento-ohjaimet, tutkan piirto ja peliäänet |
| [game.js](game.js) | Pelisilmukka, pelaajan lento, yhteinen HUD ja tehtävien kytkentä |
| [tests/mission.test.js](tests/mission.test.js) | Maayksikön reitit, tehtävien tavoitteet ja kampanjan eteneminen |
| [GDD.md](GDD.md) | Pelisuunnitelma, kentän rakenne, taistelusäännöt ja käyttöliittymän palaute |

`index.html` lataa tavalliset `defer`-skriptit riippuvuusjärjestyksessä, joten pelin voi avata suoraan tiedostosta.

### Uuden tehtävän tai kentän lisääminen

1. Lisää tehtäväkortti kansioon `missions/`. Määritä tehtävän tunniste, kenttä, tehtävänanto ja tavoitteen etenemissäännöt.
2. Kytke sama tunniste tehtävän toteutukseen kansiossa `gameplay/modes/`. Toteutus alustaa tehtävän, päivittää sen tilan lennon aikana ja antaa laskurien tiedot HUDille.
3. Lisää tehtävä kampanjan `stages`-listaan ja uudet skriptit `index.html`:ään ennen niitä käyttäviä skriptejä. Tallennukset viittaavat tehtävänumeroihin, joten lisää uudet tehtävät listan loppuun, jotta aiemmat tallennukset osoittavat edelleen samaan tehtävään.
4. Jos tehtävälle tulee uusi kenttä, lisää sen rajat, lähtöpaikka ja kohteet kansioon `levels/`. Kenttäkohtainen 3D-geometria kuuluu kansioon `rendering/worlds/`. Uudenlaisen kentän piirto ja törmäystarkistukset kytketään renderöijään.

### Tavalliset muutokset

| Kun muutat | Tarkista myös |
| --- | --- |
| Joen mutkia, tietä tai sillan sijaintia | Pidä `terrainHeight`, `worldFragment` ja sillan näkyvä geometria linjassa. Tarkista sillan yli kulkevan hyökkääjäryhmän reitti. |
| Tankkeja tai partioita | Muokkaa tehtävätiedoston hyökkäysreittejä, reservin asemapisteitä tai ilmapartioita. Lennä reitti läpi ja tarkista, että yksiköt pysyvät kuivalla maalla, kannella tai niille tarkoitetussa ilmatilassa. |
| Vihollistulitusta | Säädä [aseasetuksia](gameplay/weapons.js). Tarkista näkyvät luotiviivat, maaston suoja, sarjan laukaisuväli ja väistämiseen jäävä aika. |
| Tiedustelukohteita tai iskun kuvakulmaa | Tarkista kohteiden sijainti suhteessa maastoon, tunnistamisen näkölinjat ja molempien rakennusten näkyvyys loppukohtauksessa myös kapealla näytöllä. |
| HUDia tai ohjaimia | Pidä HTML:n tunnisteet ja elementtihaut yhteensopivina. Tarkista sekä hiiri- että kosketusasettelu. |

## Tarkistus muutosten jälkeen

Tehtäväsäännöt ja kampanjan etenemisen voi tarkistaa Node.js:llä.

```sh
node --test
git diff --check
```

Tarkista myös pelin toiminta selaimessa.

1. Aloita lento, muuta katsesuuntaa, nouse, laskeudu ja kokeile tauolta jatkamista.
2. Lennä joelle ja sillalle. Kokeile osumaa veteen tai kaiteeseen ja varmista paluu tukikohtaan.
3. Tarkista tutkan lähimerkit ja reunanuoli. Katso tankin lepoasento ja tornin asteittainen kääntyminen. Varmista, että kiinteä este pysäyttää laukaukset ja liittolaisdrooni jättää tähtäämäsi lähitankin sinulle.
4. Torju hyökkääjä ja tarkista laskuri sekä vihollistappioiden säilyminen paluun jälkeen. Varmista erillisellä yrityksellä, että sama portin läpäissyt yksikkö kuluttaa yhden pisteen ja kolmas eri tunkeutuja päättää tehtävän tappioon.
5. Siirry puolustuksesta toiseen tehtävään. Tarkista, että omien tuhojen laskuri alkaa nollasta ja vetäytymisviesti tulee tehtävän edetessä.
6. Tunnista kolmannen tehtävän rakennukset. Katkaise yhden tunnistuksen näköyhteys ja tarkista, että tunnistus alkaa uudelleen. Varmista, että ohjusisku alkaa vasta molempien tunnistamisen jälkeen ja että loppuviesti seuraa ketjuräjähdystä.
7. Avaa neljäs tehtävä. Varmista, että mutka peittää sotalaivan rannalta ja tutka ohjaa sen ympäri. Tarkista, että laiva avaa tulen kantamalla ja maasto pysäyttää laukaukset. Varmista, että laiva syttyy viimeisen parven osuman jälkeen ja tankkerit jatkavat matkaa vasta uppoamisen jälkeen.
8. Avaa Minabin tehtävä. Lennä katuja pitkin torille ja varmista, että toriväki pakenee eri suuntiin. Tarkista toisella yrityksellä korkeusvaroitus, laskeutumisen vaikutus ja paluupainike, jos komentaja pakenee. Kokeile haulikkoa ja varmista, että rakennus tai siviili tähtäyslinjalla estää osuman.
9. Lataa sivu uudelleen jatkotehtävän avauduttua. Tarkista jatkovalinta, alkuasetelma ja paluu ensimmäiseen tehtävään. Kokeile pienellä näytöllä myös sauvaa, katselupyyhkäisyä sekä korkeus- ja laukaisupainikkeita.

Jos 3D-näkymä ei käynnisty, tarkista selaimen WebGL-tuki ja JavaScript-konsoli. Pelin virheilmoitus kertoo, jos selain menettää WebGL-yhteyden kesken lennon.
