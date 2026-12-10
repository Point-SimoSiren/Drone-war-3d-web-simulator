# Drone War 3D

Drone War 3D on suomenkielinen yhden pelaajan FPV-selainpeli. Kuvitteellisessa Abadanin operaatiossa droonitiimi puolustaa Halukkaiden koalition tukikohtaa. Kentällä on 36 tankkia ja kahdeksan sotilasta. Niistä 12 tankkia ja neljä sotilasta etenee kohti porttia, muut pysyvät reservissä.

## Käynnistys

1. Avaa [index.html](index.html) WebGL:ää tukevassa selaimessa.
2. Lue tehtävänanto ja valitse **Aloita puolustus**. Voit kytkeä peliäänet päälle työkalupalkista.

Selain muistaa viimeisimmän avatun tehtävän. Kun lataat sivun uudelleen, voit valita **Jatka tehtävästä 2** tai **Jatka tehtävästä 3** ja aloittaa kyseisen tehtävän alusta. **Aloita peli alusta** käynnistää ensimmäisen tehtävän uudelleen ja säilyttää aiemmin avatun tehtävän valittavana.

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
| Aloita peli alusta | **Uusi lento** työkalupalkissa | **Uusi lento** työkalupalkissa |

Jos selain ei lukitse osoitinta lentonäkymään, käännä kameraa vetämällä hiiren vasen painike pohjassa tai käytä nuolinäppäimiä. Voit jatkaa keskeytettyä lentoa valitsemalla **Jatka lentoa**.

## Pelaaminen

- **Seuraa tutkaa.** Vaaleanoranssi neliö on tankki, punertava piste on miehistön jäsen, punertava vinoneliö on vihollisdrooni ja vihreä ympyrä on liittolainen. Harmaat maayksiköt ovat reserviä. Reunanuoli osoittaa lähimpään hyökkääjään, jos se on tutkan kantaman ulkopuolella.
- **Hyödynnä maastoa.** Joen yli kulkee silta ja sen takana tie johtaa vuoristosolan kautta seuraavaan laaksoon. Rakennukset, sillan rakenteet ja rinteet pysäyttävät vihollisen laukaukset.
- **Seuraa rungon kuntoa.** Drooni kestää kaksi osumaa. Kolmas osuma tai törmäys tuhoaa sen. Uusi drooni ilmestyy tukikohtaan 2,7 sekunnin kuluttua, ja tehtävä jatkuu samasta tilanteesta.
- **Puolusta porttia.** Torju oranssit tankit ja punertavat maajoukot. Jokainen portin läpäisevä yksikkö kuluttaa yhden pisteen tukikohdan kolmesta pisteestä. Jo sisään päässyt yksikkökin on vielä torjuttava. Saat avuksi yhden liittolaisdroonin kerrallaan. Se antaa sinulle aikaa iskeä, kun tähtäät samaan lähitankkiin.

- **Jatka toiseen tehtävään.** Puolustuksen onnistuttua avaa **Seuraava tehtävänanto**. Saat komennuksen tuhota Abadanin alueelle jääneet tankit. Tehtävä alkaa uudella droonilla tukikohdasta, ja aiemmat hylyt ovat yhä maastossa.
- **Paikanna komentokeskus ja ammusvarasto.** Viidennen oman tankkituhoamisen jälkeen avaa jälleen **Seuraava tehtävänanto**. Lennä aseettomalla tiedusteludroonilla tutkan osoittamaan laaksoon ja pidä kumpikin rakennus hetken tähtäimen keskellä. Omien joukkojen ohjus osuu ammusvarastoon, ja ketjuräjähdyksen jälkeen saat esikunnan loppuviestin.

## Tiedostot ja vastuut

| Tiedosto | Vastuu |
| --- | --- |
| [index.html](index.html) | Pelisivu, WebGL-canvas, HUD, tutka, painikkeet ja skriptien latausjärjestys |
| [style.css](style.css) | Ulkoasu, HUDin kerrokset, pienet näytöt ja kosketusohjainten asettelu |
| [levels/abadan.js](levels/abadan.js) | Kentän lentorajat, pinnanmuodot, silta ja tukikohdan sijainti |
| [missions/abadan-defense.js](missions/abadan-defense.js) | Tehtävänanto, hyökkääjien lähtöajat ja reitit, reservi ja tulostekstit |
| [mission.js](mission.js) | Reitin eteneminen peliajalla sekä puolustuskohteen murron, voiton ja tappion säännöt |
| [flight.js](flight.js) | Korkeusverkko, 3D-mallit, WebGL-shaderit, ympäristön osumatestit ja HUD-projektio |
| [game.js](game.js) | Ohjaus, pelisilmukka, partioiden ja liittolaisen toiminta, laukaukset, vauriot ja Web Audio -äänet |
| [GDD.md](GDD.md) | Pelisuunnitelma, kentän kulku, taistelusäännöt ja käyttöliittymän palaute |

Valitse kenttä ja tehtävä lataamalla niiden skriptit `index.html`:ssä. Saman maaston seuraava puolustustehtävä voi määritellä omat tekstinsä, yksikkönsä ja reittinsä sekä käyttää samaa `MissionRules.defendBase`-sääntöä. Erilaiselle tavoitteelle voi kirjoittaa oman `createObjective`-toteutuksen ja sovittaa HUDin sen palautteeseen. Nykyisen maiseman rakennukset, jokiuoman muoto ja materiaalit piirretään edelleen `flight.js`:ssä.

### Tavalliset muutokset

| Kun muutat | Tarkista myös |
| --- | --- |
| Joen mutkia, tietä tai sillan sijaintia | Pidä `terrainHeight`, `worldFragment` ja sillan näkyvä geometria linjassa. Tarkista sillan yli kulkevan hyökkääjäryhmän reitti. |
| Tankkeja tai partioita | Muokkaa tehtävätiedoston hyökkäysreittejä, reservin asemapisteitä tai ilmapartioita. Lennä reitti läpi ja tarkista, että yksiköt pysyvät kuivalla maalla, kannella tai niille tarkoitetussa ilmatilassa. |
| Vihollistulitusta | Säädä `weapons`-asetuksia. Tarkista näkyvät luotiviivat, maaston suoja, sarjan laukaisuväli ja väistämiseen jäävä aika. |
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

Tee myös lyhyt pelikierros selaimessa.

1. Aloita lento, muuta katsesuuntaa, nouse, laskeudu ja kokeile tauolta jatkamista.
2. Lennä joelle ja sillalle. Kokeile osumaa veteen tai kaiteeseen ja varmista paluu tukikohtaan.
3. Etsi tankkeja vuorijonon takaa. Varmista, että lähialueen kohteet ja kaukainen suuntanuoli erottuvat tutkassa.
4. Tarkkaile tulitusta. Miehistön sarjassa näkyy kolme lyhyttä luotiviivaa, ja kiinteä este pysäyttää laukaukset.
5. Törmää tankkiin sekä miehistön jäseneen tai vihollisdrooniin. Tarkista hyökkääjälaskuri ja varmista, että tuhoutunut vihollinen pysyy poissa uuden droonin ilmestyessä. Tankin irronneen tornin ja mahdollisten irronneiden telaketjujen pitäisi jäädä hylyn lähelle.
6. Päästä sama yksikkö portista sisään ja varmista, että tukikohta menettää vain yhden pisteen. Kolmas eri tunkeutuja päättää tehtävän tappioon.
7. Valitse **Uusi lento** ja tarkista aloitustilanne. Kokeile samalla pienellä näytöllä sauvaa, katselupyyhkäisyä ja korkeuspainikkeita.

Jos 3D-näkymä ei käynnisty, tarkista selaimen WebGL-tuki ja JavaScript-konsoli. Pelin virheilmoitus kertoo, jos selain menettää WebGL-yhteyden kesken lennon.
