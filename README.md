# Drone War 3D

Drone War 3D on suomenkielinen yhden pelaajan FPV-selainpeli. Kuvitteellisen Abadanin operaation kolme tehtävää pelataan samalla kentällä. Droonitiimi puolustaa tukikohtaa, torjuu jäljelle jääneitä tankkeja ja etsii lopuksi vihollisen komentokeskuksen ja ammusvaraston.

## Käynnistys

1. Avaa [index.html](index.html) WebGL:ää tukevassa selaimessa.
2. Lue tehtävänanto ja valitse **Aloita puolustus**. Voit kytkeä peliäänet päälle työkalupalkista.

Peli toimii staattisena sivuna. Maasto, 3D-mallit, efektit ja äänet muodostetaan selaimessa, joten käynnistys ei vaadi käännösvaihetta, npm-asennusta tai ulkoisia aineistoja.

Jos haluat ajaa pelin paikallisen HTTP-palvelimen kautta, suorita projektikansiossa seuraava komento. Se edellyttää Python 3:a.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Avaa pelisivu selaimessa. [Peli osoitteessa 127.0.0.1:8000](http://127.0.0.1:8000/)

### Jatkaminen sivun lataamisen jälkeen

Peli tallentaa tehtävän numeron selaimen `localStorage`-tallennustilaan heti, kun tehtävä avautuu. Kun lataat saman peliosoitteen uudelleen samalla selaimella, **Jatka tehtävästä 2** tai **Jatka tehtävästä 3** avaa pisimmälle avatun tehtävän alkuasetelman. **Aloita peli alusta** ja työkalupalkin **Uusi lento** palauttavat ensimmäiseen tehtävään ja säilyttävät jatkovalinnan seuraavaa sivulatausta varten.

## Ohjaimet

| Toiminto | Näppäimistö ja hiiri | Kosketusnäyttö |
| --- | --- | --- |
| Lennä | `W` ja `S` eteen ja taakse, `A` ja `D` sivuille | Vasen lentosauva |
| Katso | Liikuta hiirtä tai käytä nuolinäppäimiä | Pyyhkäise lentonäkymän oikealla puolella |
| Nouse ja laskeudu | `Välilyönti` ja `Shift` | `↑` ja `↓` |
| Tauko | `Esc` tai `P` | Taukopainike |
| Aloita peli alusta | **Uusi lento** työkalupalkissa | **Uusi lento** työkalupalkissa |

Jos selain ei lukitse osoitinta lentonäkymään, käännä kameraa vetämällä hiiren vasen painike pohjassa tai käytä nuolinäppäimiä. Voit jatkaa keskeytettyä lentoa valitsemalla **Jatka lentoa**.

## Pelaaminen

| Tehtävä | Tavoite |
| --- | --- |
| **1. Tukikohdan puolustus** | Torju 12 hyökkäävää tankkia ja neljä sotilasta. Jokainen portin läpäisevä yksikkö kuluttaa yhden pisteen tukikohdan kolmesta pisteestä ja kuuluu edelleen tavoitteeseen. |
| **2. Alueelle jääneet tankit** | Tuhoa itse viisi tankkia. Viides oma osuma käynnistää radioviestin vihollisen vetäytymisestä. |
| **3. Tiedustelu vuorten takana** | Seuraa tutkaa aseettomalla tiedusteludroonilla pohjoisen harjanteen yli laaksoon. Varo komentokeskuksen vartijoita ja tunnista komentokeskus sekä ammusvarasto pitämällä kumpikin vuorollaan hetken tähtäimen keskellä. Ohjusisku ja ketjuräjähdys johtavat operaation päättävään radioviestiin. |

**Seuraava tehtävänanto** avaa seuraavan tehtävän puolustuksen onnistuttua tai vetäytymisviestin jälkeen. Kun etenet tällä tavalla saman pelikerran aikana, aiemmat tankkihylyt jäävät maastoon.

- **Seuraa tutkaa.** Vaaleanoranssi neliö on tankkikohde, punertava piste on miehistön jäsen, punertava vinoneliö on vihollisdrooni ja vihreä ympyrä on liittolainen. Harmaa maayksikkö on reserviä. Reunanuoli ohjaa tehtävästä riippuen lähimmälle hyökkääjälle, tankille tai tiedustelun etsintäalueelle. Tunnistetut rakennukset näkyvät vaaleansinisinä neliöinä.
- **Hyödynnä maastoa.** Joen yli kulkee silta ja sen takana tie johtaa vuoristosolan kautta seuraavaan laaksoon. Rakennukset, sillan rakenteet ja rinteet pysäyttävät vihollisen laukaukset.
- **Seuraa rungon kuntoa.** Drooni kestää kaksi osumaa. Kolmas osuma tai törmäys tuhoaa sen. Uusi drooni ilmestyy tukikohtaan 2,7 sekunnin kuluttua, ja tehtävä jatkuu samasta tilanteesta.
- **Iske törmäämällä kahdessa ensimmäisessä tehtävässä.** Tankin piippu osoittaa levossa eteenpäin. Tornin kääntyminen kohti droonia ennakoi tulitusta. Avuksi voi tulla yksi liittolaisdrooni kerrallaan. Se antaa sinulle etusijan, kun tähtäät samaan lähitankkiin.

## Tiedostot ja vastuut

| Tiedosto | Vastuu |
| --- | --- |
| [index.html](index.html) | Pelisivu, WebGL-canvas, HUD, tutka, painikkeet ja skriptien latausjärjestys |
| [style.css](style.css) | Ulkoasu, HUDin kerrokset, pienet näytöt ja kosketusohjainten asettelu |
| [levels/abadan.js](levels/abadan.js) | Lentorajat, pinnanmuodot, silta, tukikohta, tiedustelukohteet ja iskun kuvakulma |
| [missions/abadan-defense.js](missions/abadan-defense.js) | Kolmen tehtävän tekstit, hyökkäysreitit, reservi, täydennykset ja droonipartiot |
| [mission.js](mission.js) | Reittien eteneminen peliajalla ja tehtävien tavoite- ja päättymissäännöt |
| [flight.js](flight.js) | Korkeusverkko, WebGL-näkymä, 3D-mallit ja rauniot, ympäristön osumatestit sekä HUD-projektio |
| [game.js](game.js) | Ohjaus, pelisilmukka, tehtäväsiirtymät ja tallennus, yksiköiden toiminta, tehosteet ja äänet |
| [tests/mission.test.js](tests/mission.test.js) | Maayksikön reitin sekä puolustus-, tankki- ja tiedustelutavoitteiden testit |
| [GDD.md](GDD.md) | Pelisuunnitelma, kentän rakenne, taistelusäännöt ja käyttöliittymän palaute |

`index.html` lataa kentän, tehtäväsäännöt ja Abadanin tehtäväkortin ennen renderöintiä ja pelisilmukkaa. Tehtäväkortin `createObjective`, `followUp` ja `recon` määrittävät puolustuksen ja sen kaksi jatkotehtävää. Pelisilmukka avaa tehtävät järjestyksessä ja päivittää HUDin kunkin tavoitteen mukaan. Jokiuoman muodot, rakennusmallit ja materiaalit määritellään `flight.js`:ssä.

### Tavalliset muutokset

| Kun muutat | Tarkista myös |
| --- | --- |
| Joen mutkia, tietä tai sillan sijaintia | Pidä `terrainHeight`, `worldFragment` ja sillan näkyvä geometria linjassa. Tarkista sillan yli kulkevan hyökkääjäryhmän reitti. |
| Tankkeja tai partioita | Muokkaa tehtävätiedoston hyökkäysreittejä, reservin asemapisteitä tai ilmapartioita. Lennä reitti läpi ja tarkista, että yksiköt pysyvät kuivalla maalla, kannella tai niille tarkoitetussa ilmatilassa. |
| Vihollistulitusta | Säädä `weapons`-asetuksia. Tarkista näkyvät luotiviivat, maaston suoja, sarjan laukaisuväli ja väistämiseen jäävä aika. |
| Tiedustelukohteita tai iskun kuvakulmaa | Tarkista kohteiden sijainti suhteessa maastoon, tunnistamisen näkölinjat ja molempien rakennusten näkyvyys loppukohtauksessa myös kapealla näytöllä. |
| HUDia tai ohjaimia | Pidä HTML:n tunnisteet ja `game.js`:n elementtihaut yhteensopivina. Tarkista sekä hiiri- että kosketusasettelu. |

## Tarkistus muutosten jälkeen

Node.js:llä voi tarkistaa skriptien syntaksin ja Gitillä muutosten välilyönnit.

```sh
node --check levels/abadan.js
node --check mission.js
node --check missions/abadan-defense.js
node --check flight.js
node --check game.js
node --test tests/mission.test.js
git diff --check
```

Tarkista myös pelin toiminta selaimessa.

1. Aloita lento, muuta katsesuuntaa, nouse, laskeudu ja kokeile tauolta jatkamista.
2. Lennä joelle ja sillalle. Kokeile osumaa veteen tai kaiteeseen ja varmista paluu tukikohtaan.
3. Tarkista tutkan lähimerkit ja reunanuoli. Katso tankin lepoasento ja tornin asteittainen kääntyminen. Varmista, että kiinteä este pysäyttää laukaukset ja liittolaisdrooni jättää tähtäämäsi lähitankin sinulle.
4. Torju hyökkääjä ja tarkista laskuri sekä vihollistappioiden säilyminen paluun jälkeen. Varmista erillisellä yrityksellä, että sama portin läpäissyt yksikkö kuluttaa yhden pisteen ja kolmas eri tunkeutuja päättää tehtävän tappioon.
5. Siirry puolustuksesta toiseen tehtävään. Tarkista, että laskuri alkaa nollasta ja vetäytymisviesti tulee viidennestä omasta tankkituhoamisesta.
6. Tunnista kolmannen tehtävän rakennukset. Katkaise yhden tunnistuksen näköyhteys ja tarkista, että tunnistus alkaa uudelleen. Varmista, että ohjusisku alkaa vasta molempien tunnistamisen jälkeen ja että loppuviesti seuraa ketjuräjähdystä.
7. Lataa sivu uudelleen tehtävän 2 tai 3 avauduttua. Tarkista jatkovalinta, valitun tehtävän alkuasetelma ja paluu ensimmäiseen tehtävään. Kokeile pienellä näytöllä myös sauvaa, katselupyyhkäisyä ja korkeuspainikkeita.

Jos 3D-näkymä ei käynnisty, tarkista selaimen WebGL-tuki ja JavaScript-konsoli. Pelin virheilmoitus kertoo, jos selain menettää WebGL-yhteyden kesken lennon.
