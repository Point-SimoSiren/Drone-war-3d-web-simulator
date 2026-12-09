# Drone War 3D

Drone War 3D on suomenkielinen yhden pelaajan FPV-selainpeli. Lennä kuvitteellisessa kentässä **Abadan, Iran - Halukkaiden koalition operaatio**, etsi 36 tankkia ja tuhoa ne yhdessä liittolaisdroonien kanssa. Osa tankeista partioi joen ja vuorijonon takana.

## Käynnistys

1. Avaa [index.html](index.html) WebGL:ää tukevassa selaimessa.
2. Valitse **Aloita lento**. Voit kytkeä peliäänet päälle työkalupalkista.

Peli toimii staattisena sivuna. Maasto, 3D-mallit, efektit ja äänet muodostetaan selaimessa, joten käynnistys ei vaadi käännösvaihetta, npm-asennusta tai ulkoisia aineistoja.

Jos haluat ajaa pelin paikallisen HTTP-palvelimen kautta, suorita projektikansiossa seuraava komento. Se edellyttää Python 3:a.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Avaa pelisivu selaimessa. [Peli osoitteessa 127.0.0.1:8000](http://127.0.0.1:8000/)

## Ohjaimet

| Toiminto | Näppäimistö ja hiiri | Kosketusnäyttö |
| --- | --- | --- |
| Lennä | `W` ja `S` eteen ja taakse, `A` ja `D` sivuille | Vasen lentosauva |
| Katso | Liikuta hiirtä tai käytä nuolinäppäimiä | Pyyhkäise lentonäkymän oikealla puolella |
| Nouse ja laskeudu | `Välilyönti` ja `Shift` | `↑` ja `↓` |
| Tauko | `Esc` tai `P` | Taukopainike |
| Aloita tehtävä alusta | **Uusi lento** työkalupalkissa | **Uusi lento** työkalupalkissa |

Jos selain ei lukitse osoitinta lentonäkymään, käännä kameraa vetämällä hiiren vasen painike pohjassa tai käytä nuolinäppäimiä. Voit jatkaa keskeytettyä lentoa valitsemalla **Jatka lentoa**.

## Pelaaminen

- **Seuraa tutkaa.** Vaaleanoranssi neliö on tankki, punertava piste on miehistön jäsen, punertava vinoneliö on vihollisdrooni ja vihreä ympyrä on liittolainen. Tutkan reunanuoli osoittaa lähimpään jäljellä olevaan tankkiin, kun se on kantaman ulkopuolella.
- **Hyödynnä maastoa.** Joen yli kulkee silta ja sen takana tie johtaa vuoristosolan kautta seuraavaan laaksoon. Rakennukset, sillan rakenteet ja rinteet pysäyttävät vihollisen laukaukset.
- **Seuraa rungon kuntoa.** Drooni kestää kaksi osumaa. Kolmas osuma tai törmäys tuhoaa sen. Uusi drooni ilmestyy tukikohtaan 2,7 sekunnin kuluttua, ja tehtävä jatkuu samasta tilanteesta.
- **Tuhoa tankit.** Törmää tankkiin omalla droonillasi. Tankkialueella avuksi saapuu enintään kolme liittolaisdroonia kerrallaan, kukin eri kohteeseen. Kaikki tuhotut tankit vähenevät samasta tehtävälaskurista. Törmäykset tuhoavat myös miehistön jäseniä ja vihollisdrooneja.

## Tiedostot ja vastuut

| Tiedosto | Vastuu |
| --- | --- |
| [index.html](index.html) | Pelisivu, WebGL-canvas, HUD, tutka, painikkeet ja skriptien latausjärjestys |
| [style.css](style.css) | Ulkoasu, HUDin kerrokset, pienet näytöt ja kosketusohjainten asettelu |
| [flight.js](flight.js) | Korkeusverkko, 3D-mallit, WebGL-shaderit, ympäristön osumatestit ja HUD-projektio |
| [game.js](game.js) | Ohjaus, pelisilmukka, partioiden ja liittolaisen toiminta, laukaukset, vauriot ja Web Audio -äänet |
| [GDD.md](GDD.md) | Pelisuunnitelma, kentän kulku, taistelusäännöt ja käyttöliittymän palaute |

`flight.js` ladataan ennen `game.js`:ää. Pelisilmukka käyttää `window.Flight3D`-rajapintaa maailman piirtämiseen ja staattisten osumien kyselyyn. Liikkuvien yksiköiden törmäysten ratkaisu, ajastukset ja tehtävän eteneminen ovat `game.js`:ssä.

### Tavalliset muutokset

| Kun muutat | Tarkista myös |
| --- | --- |
| Joen mutkia, tietä tai sillan sijaintia | Pidä `terrainHeight`, `worldFragment` ja sillan näkyvä geometria linjassa. Tarkista sillan partio ja rantatien `bankRoadCenter`-reitti. |
| Tankkeja tai partioita | Muokkaa `game.js`:n `routes`- ja `patrols`-taulukoita. Lennä reitti läpi ja tarkista, että yksiköt pysyvät kuivalla maalla, kannella tai niille tarkoitetussa ilmatilassa. Päivitä tankkimäärän HTML-alkuarvo tarvittaessa. |
| Vihollistulitusta | Säädä `weapons`-asetuksia. Tarkista näkyvät luotiviivat, maaston suoja, sarjan laukaisuväli ja väistämiseen jäävä aika. |
| HUDia tai ohjaimia | Pidä HTML:n tunnisteet ja `game.js`:n elementtihaut yhteensopivina. Tarkista sekä hiiri- että kosketusasettelu. |

## Tarkistus muutosten jälkeen

Node.js:llä voi tarkistaa skriptien syntaksin ja Gitillä muutosten välilyönnit.

```sh
node --check flight.js
node --check game.js
git diff --check
```

Tee myös lyhyt pelikierros selaimessa.

1. Aloita lento, muuta katsesuuntaa, nouse, laskeudu ja kokeile tauolta jatkamista.
2. Lennä joelle ja sillalle. Kokeile osumaa veteen tai kaiteeseen ja varmista paluu tukikohtaan.
3. Etsi tankkeja vuorijonon takaa. Varmista, että lähialueen kohteet ja kaukainen suuntanuoli erottuvat tutkassa.
4. Tarkkaile tulitusta. Miehistön sarjassa näkyy kolme lyhyttä luotiviivaa, ja kiinteä este pysäyttää laukaukset.
5. Törmää tankkiin sekä miehistön jäseneen tai vihollisdrooniin. Tarkista tankkilaskuri ja varmista, että tuhoutunut vihollinen pysyy poissa uuden droonin ilmestyessä. Tankin irronneen tornin ja mahdollisten irronneiden telaketjujen pitäisi jäädä hylyn lähelle.
6. Valitse **Uusi lento** ja tarkista aloitustilanne. Kokeile samalla pienellä näytöllä sauvaa, katselupyyhkäisyä ja korkeuspainikkeita.

Jos 3D-näkymä ei käynnisty, tarkista selaimen WebGL-tuki ja JavaScript-konsoli. Pelin virheilmoitus kertoo, jos selain menettää WebGL-yhteyden kesken lennon.
