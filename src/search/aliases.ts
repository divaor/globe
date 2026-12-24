// The names people use that are not the ones on the map (v0.89.0): short names (UK, NYC, the EU), a country called by
// its largest part (Holland), what a place's own people call it (Deutschland, Köln), names in Spanish that differ from
// ours, former names (Burma, Constantinople) and the everyday names of languages (Tagalog, Farsi). The search box finds
// a thing by any of them and says which one it was: "Another name: Tagalog", "Old name: Burma".
// Written by hand, by kind and what it names: a country's id, "city|country", a language's or a currency's code, an
// organisation's key, or for everything else (buildings, religions, breeds, animals…) its exact English name in the
// data. `|` between names; `*` before a former one; `+` before what is a part of it (Catholicism, of Christianity). scripts/test/search.mjs checks that every target exists.
// No browser code.
import { fold, matcher } from '../ui/match';

const COUNTRIES: Record<string, string> = {
  GBR: 'UK|U.K.|Great Britain|Britain|GB|Gran Bretaña|Grã-Bretanha|Grande-Bretagne|Großbritannien|Royaume-Uni|R.U.',
  USA: 'US|U.S.|U.S.A.|United States|America|the States|EE. UU.|EEUU|EE.UU.|Estados Unidos de América|EUA|Estados Unidos da América|Amerika',
  NLD: 'Holland|Holanda|Nederland|The Netherlands|Hollande|Países Baixos|Pays-Bas|Niederlande', CHN: 'China|PRC|P.R.C.|Mainland China|Zhongguo|República Popular China', TWN: 'Republic of China|Chinese Taipei|*Formosa',
  MMR: '*Burma|*Birmania|*Birmânia|*Birmanie|*Birma', THA: '*Siam|Prathet Thai|*Sião', IRN: '*Persia|Islamic Republic of Iran|*Pérsia|*Perse|*Persien', LKA: '*Ceylon|*Ceilán|*Ceilão|*Ceylan', COD: 'DRC|DR Congo|D.R. Congo|Congo-Kinshasa|Congo Kinshasa|RD Congo|RDC|*Zaire|*Belgian Congo|*Congo Belga|*Zaïre|Kongo-Kinshasa|RD Kongo|RD do Congo',
  COG: 'Congo-Brazzaville|Congo Brazzaville|Congo', ETH: '*Abyssinia|*Abisinia', ZWE: '*Rhodesia|*Rodesia|*Southern Rhodesia', ZMB: '*Northern Rhodesia', SWZ: '*Swaziland|*Suazilandia|*Swazilandia|*Swasiland|*Suazilândia', MKD: 'Macedonia|FYROM|*Former Yugoslav Republic of Macedonia|Macédoine|Macedônia|Mazedonien',
  BFA: 'Burkina|*Upper Volta|*Alto Volta', BEN: '*Dahomey', GHA: '*Gold Coast', MLI: '*French Sudan', MWI: '*Nyasaland', BWA: '*Bechuanaland', LSO: '*Basutoland', NAM: '*South West Africa|*South-West Africa',
  TZA: '*Tanganyika', CAF: 'CAR|*Ubangi-Shari|*Oubangui-Chari', GNQ: '*Spanish Guinea|*Guinea Española', GNB: '*Portuguese Guinea|Guinea-Bisáu', BLZ: '*British Honduras|*Honduras Británica|Belice', GUY: '*British Guiana|Guayana', SUR: '*Dutch Guiana|Surinam',
  COL: '*New Granada|*Nueva Granada', MEX: '*New Spain|*Nueva España|Méjico', KIR: '*Gilbert Islands', TUV: '*Ellice Islands', VUT: '*New Hebrides|*Nuevas Hébridas', IDN: '*Dutch East Indies|*Indias Orientales Neerlandesas', JOR: '*Transjordan', BGD: '*East Pakistan',
  KHM: 'Kampuchea|*Khmer Republic|Camboya', VNM: 'Viet Nam|*Annam', LAO: 'Lao PDR|Lao People’s Democratic Republic', ARE: 'UAE|U.A.E.|Emirates|The Emirates|EAU|Emiratos|Emiratos Árabes|*Trucial States|Émirats|Emirados|Emirate|VAE', SAU: 'KSA|Saudi|Arabia Saudí|Arabia Saudita',
  VAT: 'Vatican|Holy See|Vaticano|Santa Sede|The Vatican', KOR: 'Korea|Republic of Korea|ROK|Corea|Hanguk|South Corea|Corée du Sud|Coreia do Sul|Südkorea', PRK: 'DPRK|Democratic People’s Republic of Korea|Corea del Norte|Choson|Corée du Nord|Coreia do Norte|Nordkorea', RUS: 'Russian Federation|Federación Rusa|Rossiya', BLR: '*Belorussia|*Byelorussia|Bielorrusia|*Weißrussland|*Biélorussie|*Bielorrússia',
  TUR: 'Türkiye|Turkiye|Asia Minor', CZE: 'Czechia|Chequia|Česko|Czech Lands|Tchéquie|Tschechien|Tchéquia|República Checa|République tchèque|Tschechische Republik', SVK: 'Slovak Republic|Slovensko', CIV: 'Côte d’Ivoire|Cote d’Ivoire|Costa de Marfil|Costa do Marfim|Elfenbeinküste', TLS: 'Timor-Leste|Timor Leste|*Portuguese Timor|Osttimor|Timor oriental', CPV: 'Cabo Verde|Cape Verde Islands|Kap Verde|Cap-Vert', FSM: 'Micronesia|FSM',
  PNG: 'PNG|Papua', PHL: 'Pilipinas|The Philippines', TTO: 'Trinidad|Tobago|T&T', KNA: 'St Kitts and Nevis|St Kitts|Nevis|Saint Kitts', LCA: 'St Lucia|St. Lucia', VCT: 'St Vincent|St. Vincent|Saint Vincent|St Vincent and the Grenadines|The Grenadines', ATG: 'Antigua|Barbuda',
  BIH: 'Bosnia|Herzegovina|Bosnia-Herzegovina|BiH', MDA: '*Moldavia|*Bessarabia|*Besarabia|*Moldawien|*Moldavie|*Moldávia', KGZ: 'Kirghizia|*Kirghizia', TKM: 'Turkmenia', PSE: 'Palestinian Territories|State of Palestine|Territorios Palestinos|West Bank and Gaza', BRN: 'Brunei Darussalam', STP: 'São Tomé|Sao Tome|Santo Tomé',
  DEU: 'Deutschland|Federal Republic of Germany|FRG', AUT: 'Österreich', CHE: 'Schweiz|Suisse|Svizzera|Helvetia|Swiss', ESP: 'España|Espanya', ITA: 'Italia', GRC: 'Hellas|Hellenic Republic|Ellada|Hélade', IRL: 'Éire|Eire|Republic of Ireland|Emerald Isle', SWE: 'Sverige', NOR: 'Norge|Noreg', DNK: 'Danmark',
  FIN: 'Suomi', ISL: 'Ísland', POL: 'Polska', HUN: 'Magyarország', HRV: 'Hrvatska', ALB: 'Shqipëria', ROU: 'Rumania|Roumania|România', BGR: 'Bulgariya', UKR: 'Ukrayina', LTU: 'Lietuva', LVA: 'Latvija', EST: 'Eesti', BEL: 'België|Belgique', SRB: 'Srbija', SVN: 'Slovenija', MNE: 'Crna Gora',
  GEO: 'Sakartvelo', ARM: 'Hayastan', AZE: 'Azərbaycan', JPN: 'Nippon|Nihon|Land of the Rising Sun', IND: 'Bharat|Hindustan|Hindustán', EGY: 'Misr', MAR: 'Maroc|Al-Maghrib', DZA: 'Al-Jazair', LBN: 'Lubnan', NZL: 'Aotearoa|NZ', AUS: 'Oz|Down Under|*New Holland|*Nueva Holanda', PER: 'Perú',
  BRA: 'Brasil', DOM: 'DR|D.R.|Dominicana', HTI: '*Saint-Domingue|Ayiti', PRI: 'Borinquen', FLK: 'Falklands|The Falklands|Malvinas|Islas Malvinas', SHN: 'St Helena|St. Helena', GRL: 'Kalaallit Nunaat', FRO: 'Faroes|Faeroe Islands', MAC: 'Macao', HKG: 'HK|H.K.', SGP: 'Singapura',
  MDV: 'Maldive Islands', WSM: '*Western Samoa', PLW: 'Belau', MDG: '*Malagasy Republic', VIR: 'US Virgin Islands|USVI', VGB: 'BVI', BLM: 'St Barts|St Barths|Saint Barts', SXM: 'St Maarten|St Martin', MAF: 'St Martin', ESH: 'Sahrawi Republic|SADR|*Spanish Sahara|*Sáhara Español', MRT: 'Mauretania',
};

/** Its name in the map's data and its country's id. */
const CITIES: Record<string, string> = {
  'New York City|USA': 'Nova York|Nova Iorque|NYC|New York|Big Apple|Nueva York|The Big Apple|Gran Manzana|N.Y.C.|*New Amsterdam', 'Los Angeles|USA': 'LA|L.A.|City of Angels', 'San Francisco|USA': 'San Fran|Frisco|SF|S.F.', 'Washington|USA': 'DC|D.C.|Washington DC|Washington D.C.',
  'Philadelphia|USA': 'Philly', 'Las Vegas|USA': 'Vegas|Sin City', 'New Orleans|USA': 'NOLA|Big Easy|Nueva Orleans', 'Chicago|USA': 'Windy City|Chi-Town', 'Detroit|USA': 'Motor City|Motown', 'Boston|USA': 'Beantown', 'Atlanta|USA': 'ATL', 'Mexico City|MEX': 'CDMX|DF|D.F.|Mexico DF|Mexico D.F.|México DF|México D.F.|*Tenochtitlan',
  'Mumbai|IND': '*Bombay', 'Kolkata|IND': '*Calcutta|*Calcuta', 'Chennai|IND': '*Madras', 'Bengaluru|IND': '*Bangalore', 'New Delhi|IND': 'Nueva Delhi|Dilli', 'Varanasi|IND': 'Benares|Banaras|Benarés', 'Thiruvananthapuram|IND': 'Trivandrum', 'Kochi|IND': 'Cochin|Cochín', 'Pune|IND': 'Poona', 'Vadodara|IND': 'Baroda', 'Kanpur|IND': 'Cawnpore', 'Pondicherry|IND': 'Puducherry',
  'Beijing|CHN': 'Peking|*Peiping', 'Guangzhou|CHN': 'Canton|Cantón', 'Nanjing|CHN': 'Nanking|Nankín', 'Chongqing|CHN': 'Chungking', 'Tianjin|CHN': 'Tientsin', 'Xiamen|CHN': 'Amoy', 'Shenyang|CHN': '*Mukden', 'Xi\'an|CHN': 'Xian|Sian|*Chang’an', 'Qingdao|CHN': 'Tsingtao',
  'Ho Chi Minh City|VNM': 'Saigon|Saigón|HCMC', 'Yangon|MMR': 'Rangoon|Rangún', 'Bangkok|THA': 'Krung Thep|BKK', 'Kuala Lumpur|MYS': 'KL|K.L.', 'Jakarta|IDN': '*Batavia|Yakarta', 'Yogyakarta City|IDN': 'Jogja|Jogjakarta', 'Phnom Penh|KHM': 'Nom Pen', 'Dhaka|BGD': 'Dacca|Daca', 'Seoul|KOR': '*Keijo|Seúl', 'Tokyo|JPN': '*Edo|*Yedo|Tokio',
  'Istanbul|TUR': '*Constantinople|*Constantinopla|*Byzantium|*Bizancio|Stamboul|Stambul', 'Ankara|TUR': '*Angora', 'İzmir|TUR': '*Smyrna|*Esmirna', 'Thessaloniki|GRC': 'Salonica|Salonika|Salónica|Thessalonica', 'Athens|GRC': 'Athina',
  'Saint Petersburg|RUS': 'St Petersburg|St. Petersburg|*Leningrad|*Leningrado|*Petrograd|*Petrogrado', 'Volgograd|RUS': '*Stalingrad|*Stalingrado|*Tsaritsyn', 'Kaliningrad|RUS': '*Königsberg|*Koenigsberg', 'Moscow|RUS': 'Moskva', 'Yekaterinburg|RUS': '*Sverdlovsk|Ekaterinburg', 'Nizhny Novgorod|RUS': '*Gorky|*Gorki', 'Samara|RUS': '*Kuybyshev', 'Tver|RUS': '*Kalinin',
  'Astana|KAZ': '*Nursultan|*Nur-Sultan|*Akmola|*Tselinograd', 'Almaty|KAZ': 'Alma-Ata|*Alma-Ata|*Verny', 'Bishkek|KGZ': '*Frunze', 'Dushanbe|TJK': '*Stalinabad', 'Tbilisi|GEO': '*Tiflis', 'Yerevan|ARM': 'Erevan|Erivan', 'Tashkent|UZB': 'Taskent',
  'Kyiv|UKR': 'Kiev', 'Odessa|UKR': 'Odesa', 'Kharkiv|UKR': 'Kharkov|Járkov', 'Lviv|UKR': 'Lvov|Lwów|Lemberg|Leópolis', 'Dnipro|UKR': '*Dnipropetrovsk|*Dnepropetrovsk|*Yekaterinoslav', 'Donetsk|UKR': '*Stalino|*Yuzovka', 'Mariupol|UKR': '*Zhdanov',
  'Vienna|AUT': 'Wien', 'Munich|DEU': 'München', 'Cologne|DEU': 'Köln|Koeln', 'Nuremberg|DEU': 'Nürnberg|Nuernberg', 'Hanover|DEU': 'Hannover', 'Frankfurt|DEU': 'Frankfurt am Main', 'Chemnitz|DEU': '*Karl-Marx-Stadt',
  'Prague|CZE': 'Praha', 'Bratislava|SVK': '*Pressburg|*Pozsony|*Presburgo', 'Warsaw|POL': 'Warszawa', 'Kraków|POL': 'Cracow|Krakau|Cracovia', 'Gdańsk|POL': '*Danzig|Dánzig', 'Wrocław|POL': '*Breslau|Breslavia', 'Szczecin|POL': '*Stettin', 'Łódź|POL': 'Lodz', 'Poznań|POL': 'Posen',
  'Belgrade|SRB': 'Beograd', 'Bucharest|ROU': 'București|Bucuresti', 'Timișoara|ROU': 'Temesvár', 'Cluj-Napoca|ROU': 'Kolozsvár|Klausenburg|Cluj', 'Zagreb|HRV': '*Agram', 'Ljubljana|SVN': '*Laibach|Liubliana', 'Podgorica|MNE': '*Titograd', 'Vilnius|LTU': '*Vilna|*Wilno', 'Tallinn|EST': '*Reval', 'Helsinki|FIN': 'Helsingfors', 'Oslo|NOR': '*Christiania|*Kristiania', 'Copenhagen|DNK': 'København|Kobenhavn', 'Gothenburg|SWE': 'Göteborg|Goteborg|Gotemburgo',
  'Rome|ITA': 'Roma|Eternal City|Ciudad Eterna', 'Florence|ITA': 'Firenze', 'Venice|ITA': 'Venezia|Venedig', 'Milan|ITA': 'Milano', 'Naples|ITA': 'Napoli', 'Turin|ITA': 'Torino', 'Genoa|ITA': 'Genova', 'Lisbon|PRT': 'Lisboa', 'Porto|PRT': 'Oporto', 'Seville|ESP': 'Sevilla', 'Zaragoza|ESP': 'Saragossa', 'Barcelona|ESP': 'Barna|BCN', 'Donostia-San Sebastián|ESP': 'San Sebastián|Donostia', 'Pamplona|ESP': 'Iruña', 'Vitoria-Gasteiz|ESP': 'Vitoria|Gasteiz', 'Bilbao|ESP': 'Bilbo',
  'Paris|FRA': 'City of Light|Ciudad de la Luz|Ciudad Luz', 'Nice|FRA': 'Niza', 'Marseille|FRA': 'Marseilles', 'Lyon|FRA': 'Lyons', 'Strasbourg|FRA': 'Strassburg|Straßburg', 'Geneva|CHE': 'Genève|Genf', 'Basel|CHE': 'Basle|Bâle', 'Bern|CHE': 'Berne', 'Zürich|CHE': 'Zurich', 'Brussels|BEL': 'Bruxelles|Brussel', 'Antwerp|BEL': 'Antwerpen|Anvers|Amberes', 'Bruges|BEL': 'Brugge|Brujas', 'Ghent|BEL': 'Gent|Gand|Gante', 'Liège|BEL': 'Luik|Lüttich',
  'The Hague|NLD': 'Den Haag|’s-Gravenhage|Haag', 'London|GBR': 'Londinium|The Big Smoke', 'Edinburgh|GBR': 'Auld Reekie', 'Belfast|GBR': 'Béal Feirste', 'Dublin|IRL': 'Baile Átha Cliath', 'Cork|IRL': 'Corcaigh', 'Kingston upon Hull|GBR': 'Hull', 'Newcastle upon Tyne|GBR': 'Newcastle',
  'Buenos Aires|ARG': 'BA|Baires|Bs As|CABA', 'Rio de Janeiro|BRA': 'Rio|Cidade Maravilhosa', 'São Paulo|BRA': 'Sampa', 'Belo Horizonte|BRA': 'BH', 'Salvador|BRA': 'Salvador da Bahia', 'Bogotá|COL': 'Santa Fe de Bogotá|Santafé', 'Cuzco|PER': 'Cusco|Qosqo', 'Santo Domingo|DOM': '*Ciudad Trujillo', 'Asunción|PRY': 'Asuncion',
  'Cairo|EGY': 'Al-Qahirah|El Cairo', 'Alexandria|EGY': 'Al-Iskandariya', 'Jerusalem|ISR': 'Al-Quds|Yerushalayim', 'Damascus|SYR': 'Dimashq', 'Mecca|SAU': 'Makkah|La Meca', 'Medina|SAU': 'Madinah', 'Jeddah|SAU': 'Jiddah|Yeda', 'Casablanca|MAR': 'Casa|Dar el-Beida', 'Marrakesh|MAR': 'Marrakech', 'Algiers|DZA': 'Alger', 'Tangier|MAR': 'Tangiers|Tanger', 'Fez|MAR': 'Fes', 'Baghdad|IRQ': 'Bagdad',
  'Kinshasa|COD': '*Léopoldville|*Leopoldville', 'Lubumbashi|COD': '*Elisabethville|*Élisabethville', 'Kisangani|COD': '*Stanleyville', 'Harare|ZWE': '*Salisbury', 'Maputo|MOZ': '*Lourenço Marques', 'Pretoria|ZAF': 'Tshwane', 'Johannesburg|ZAF': 'Joburg|Jozi|eGoli', 'Port Elizabeth|ZAF': 'Gqeberha', 'Cape Town|ZAF': 'Kaapstad', 'Banjul|GMB': '*Bathurst', 'Malabo|GNQ': '*Santa Isabel', 'N\'Djamena|TCD': 'Ndjamena|Yamena|*Fort-Lamy|*Fort Lamy',
  'Sydney|AUS': 'Emerald City', 'Darwin|AUS': '*Palmerston', 'Brisbane|AUS': 'Brissie', 'Auckland|NZL': 'Tāmaki Makaurau', 'Wellington|NZL': 'Te Whanganui-a-Tara', 'Karachi|PAK': 'Kurrachee', 'Faisalabad|PAK': '*Lyallpur', 'Taipei|TWN': 'Taipéi', 'Ulaanbaatar|MNG': 'Ulan Bator|Ulán Bator|*Urga', 'Pyongyang|PRK': 'Pionyang', 'Toronto|CAN': 'Hogtown|The Six', 'Iqaluit|CAN': '*Frobisher Bay', 'Nuuk|GRL': '*Godthåb|*Godthab',
};

/** By code (ISO 639-3), as in attributes/regional-languages.json and countries.json. */
const LANGUAGES: Record<string, string> = {
  fil: 'Tagalog|Filipino|Pilipino|Tagalo', zho: 'Mandarim|Mandarín|Mandarin|Chinese|Putonghua|Chino|Standard Chinese|Hanyu', yue: 'Yue|Cantonés|Guangdonghua', nan: 'Hokkien|Hoklo|Taiwanese|Teochew|Min Nan|Southern Min', wuu: 'Shanghainese|Wu|Shanghainés', hak: 'Kejia', cdo: 'Fuzhounese|Eastern Min',
  fas: 'Farsi|Farsí|Parsi|Persa', prs: 'Afghan Persian|Farsi Dari', tgk: 'Tajiki', spa: 'Castilian|Castellano|Español', cat: 'Valencian|Valenciano|Català|Mallorquín|Balearic', eus: 'Euskera|Euskara|Vasco|Vascuence', glg: 'Galego', ast: 'Bable|Asturleonese', por: 'Português|Brazilian|Brasileño', fra: 'Français', deu: 'Deutsch',
  ita: 'Italiano', nld: 'Flemish|Nederlands|Vlaams', gsw: 'Schwyzerdütsch|Schweizerdeutsch|Alsatian|Suizo alemán', nds: 'Plattdeutsch|Platt|Low Saxon', fry: 'Frisian|Frysk|Frisón', eng: 'Inglés', gle: 'Gaeilge|Irish Gaelic|Gaelic|Gaélico|Erse', gla: 'Gaelic|Gàidhlig|Gaélico escocés|Gaélico', cym: 'Cymraeg|Galés', bre: 'Brezhoneg', sco: 'Lallans|Lowland Scots',
  ell: 'Hellenic|Ellinika|Griego', ron: 'Moldovan|Moldavian|Moldavo|Română', roh: 'Rumantsch|Romansch|Romanche', srp: 'Serbo-Croatian|Serbocroata', hrv: 'Serbo-Croatian|Serbocroata', bos: 'Serbo-Croatian|Serbocroata', rom: 'Romany|Romaní', smi: 'Saami|Sámi', fin: 'Suomi', hun: 'Magyar|Húngaro', sqi: 'Shqip', bel: 'Byelorussian|Bielorruso', rus: 'Russkiy',
  heb: 'Ivrit|Hebreo', ara: 'Árabe|Al-Arabiyya', kmr: 'Kurdish|Kurdo|Kurmancî', ckb: 'Kurdish|Central Kurdish|Kurdo|Soranî', sdh: 'Kurdish|Kurdo', tur: 'Türkçe', kat: 'Kartuli', hye: 'Hayeren', aze: 'Azeri|Azerí', uig: 'Uighur|Uyghur|Uigur', kir: 'Kirghiz', bod: 'Tibetan|Zang', tzm: 'Berber|Tamazight|Amazigh|Bereber', shi: 'Berber|Shilha|Tachelhit|Bereber', rif: 'Berber|Tamazight|Bereber', kab: 'Berber|Taqbaylit|Bereber', ber: 'Amazigh|Bereber',
  hin: 'Hindustani|Hindustaní', urd: 'Hindustani|Hindustaní', ben: 'Bangla|Bengalí', pan: 'Panjabi|Panyabí|Gurmukhi', ori: 'Oriya', mal: 'Malabar', sin: 'Singhalese|Sinhalese|Cingalés', nep: 'Gorkhali', pus: 'Pashtu|Pushto|Pashto|Afghan|Pastún', mni: 'Manipuri', new: 'Newari', kas: 'Koshur', rkt: 'Rajbanshi',
  mya: 'Burman|Birmano|Bama', msa: 'Bahasa|Bahasa Melayu|Malaysian|Malayo', ind: 'Bahasa|Bahasa Indonesia', vie: 'Annamese', khm: 'Cambodian|Camboyano', lao: 'Laotian|Laosiano', jpn: 'Nihongo|Nippongo', kor: 'Hangul|Hangugeo', ceb: 'Bisaya|Visayan|Binisaya|Bisayan', hil: 'Ilonggo', ilo: 'Ilokano|Iloko', pam: 'Pampangan', bcl: 'Bicolano', cbk: 'Zamboangueño|Chabacano', ryu: 'Uchinaaguchi',
  swa: 'Kiswahili|Suajili|Suahili', nya: 'Chichewa|Nyanja|Chinyanja', sna: 'Chishona', zul: 'isiZulu', xho: 'isiXhosa', tsn: 'Setswana', sot: 'Sesotho', nso: 'Sepedi|Pedi', ssw: 'Swati|siSwati', tso: 'Xitsonga|Shangaan', ven: 'Tshivenda', amh: 'Amharic|Amarigna|Amárico', orm: 'Afaan Oromoo', tir: 'Tigrigna', kin: 'Rwanda|Ruanda', run: 'Rundi|Kirundi', lug: 'Ganda', kik: 'Gikuyu', luo: 'Luo',
  aka: 'Twi|Fante|Fanti|Asante|Ashanti', ful: 'Fulani|Fulfulde|Pulaar|Peul|Fula', yor: 'Yorùbá', ibo: 'Ibo', wol: 'Ouolof', mlg: 'Madagascan|Malgache', som: 'Af-Soomaali', kon: 'Kongo', kau: 'Bornu', naq: 'Nama|Damara', pcm: 'Pidgin|Naija', afr: 'Cape Dutch',
  arn: 'Mapuche|Araucanian|Araucano|Mapuzungun', que: 'Runasimi|Quichua|Kichwa', aym: 'Aimara', grn: 'Avañe’ẽ', nah: 'Aztec|Mexicano|Azteca|Náhuatl', yua: 'Maya|Mayan|Yucateco', quc: 'Quiché|K’iche', kek: 'Kekchi|Q’eqchi’', iku: 'Inuit', kal: 'Kalaallisut|Greenlandic', hat: 'Kreyol|Kreyòl|Creole|Criollo haitiano', jam: 'Patois|Patwa', gcf: 'Kreyol|Patois', srn: 'Taki Taki', gcr: 'Patois', cab: 'Black Carib',
  mri: 'Maori|Te Reo|Te Reo Māori', tpi: 'Pidgin|New Guinea Pidgin', pis: 'Pidgin', bis: 'Pidgin', div: 'Dhivehi|Divehi', isl: 'Íslenska', nob: 'Norwegian', nor: 'Norsk',
};

/** By code (ISO 4217), as in the Currency filter. */
const MONEY: Record<string, string> = {
  USD: 'Dollar|Dollars|Buck|Bucks|Greenback|American dollar|Dólar|Dólares|$', EUR: 'Euros|€', GBP: 'Pfund|Livre|Pound|Pounds|Pound sterling|Sterling|Quid|Libra|Libra esterlina|£', JPY: 'Yen|¥', CNY: 'Yuan|Renminbi|RMB', INR: 'Rupee|Rupees|Rupia|₹', CAD: 'Loonie', AUD: 'Aussie dollar', NZD: 'Kiwi dollar',
  CHF: 'Franc|Swissie|Franco suizo', RUB: 'Rouble|Ruble|Rublo|₽', KRW: 'Won', ILS: 'Shekel|Sheqel|Séquel|NIS', TRY: 'Lira', MXN: 'Peso', BRL: 'Real|Reais', ZAR: 'Rand', THB: 'Baht', VND: 'Dong', PLN: 'Zloty|Złoty', HUF: 'Forint', CZK: 'Crown|Czech crown|Koruna|Corona checa', SEK: 'Swedish crown|Krona|Corona sueca', NOK: 'Norwegian crown|Krone|Corona noruega', DKK: 'Danish crown|Corona danesa',
  UAH: 'Hryvnia|Grivna', PEN: 'Sol|Soles|Nuevo sol', VES: 'Bolívar|Bolivar|Bolívar soberano', BOB: 'Boliviano', PYG: 'Guarani', GTQ: 'Quetzal', CRC: 'Colón|Colon', NGN: 'Naira', GHS: 'Cedi', KES: 'Shilling|Chelín', EGP: 'Geneih', IRR: 'Toman|Rial', SAR: 'Riyal', AED: 'Dirham|Dírham', MAD: 'Dirham|Dírham', IDR: 'Rupiah', MYR: 'Ringgit', PHP: 'Piso', XOF: 'CFA|CFA franc|Franco CFA', XAF: 'CFA|CFA franc|Franco CFA', TWD: 'NT dollar', SGD: 'Sing dollar',
};

/** By key, as in the Alliances and organisations filter. */
const GROUPS: Record<string, string> = {
  eu: 'EU|E.U.|UE|Common Market|*EEC|*European Economic Community|*CEE|*European Community', eurozone: 'Euro area|Euro zone|Zona euro', schengen: 'Schengen|Schengen zone', nato: 'North Atlantic Treaty Organization|North Atlantic Alliance|OTAN|Alianza Atlántica|Atlantic Alliance', un: 'UN|U.N.|ONU|Organización de las Naciones Unidas',
  wto: 'WTO|OMC|*GATT', icc: 'ICC|CPI|Hague court', oecd: 'Organisation for Economic Co-operation and Development|OCDE', opec: 'OPEP|Oil cartel', commonwealth: 'British Commonwealth|Commonwealth', asean: 'Association of Southeast Asian Nations', 'african-union': 'AU|UA|*Organisation of African Unity|*OAU', 'arab-league': 'League of Arab States', gcc: 'GCC|Gulf states|Países del Golfo',
  mercosur: 'Mercosul|Southern Common Market', efta: 'EFTA|AELC|European Free Trade Association', oas: 'OAS|OEA', usmca: 'T-MEC|TMEC|*NAFTA|*TLCAN|CUSMA', ecowas: 'CEDEAO|ECOWAS', sadc: 'SADC', eac: 'EAC', nam: 'NAM|Non-Aligned', oic: 'OIC|OCI', cis: 'CIS|CEI', csto: 'CSTO|OTSC', sco: 'SCO|OCS', apec: 'APEC', v4: 'V4|Visegrad', cplp: 'CPLP|Lusophone countries', francophonie: 'La Francophonie|OIF|Francophone countries', can: 'CAN|Andean Pact|Pacto Andino', celac: 'CELAC', caricom: 'CARICOM',
};

/** Everything else, by its exact English name in the data. */
const NAMES: Record<string, string> = {
  // Religions.
  Islam: 'Muslim|Muslims|Musulmán|Musulmanes|Muçulmano|Muçulmanos|Musulman|Musulmans|Muslime|Moslem|+Sunni|+Shia|+Shiites|+Suníes|+Chiíes|+Sufism|+Sufismo', Christianity: 'Christian|Christians|Cristiano|Cristianos|Cristão|Cristãos|Chrétien|Chrétiens|Christen|+Catholicism|+Catholic|+Catholics|+Catolicismo|+Católico|+Católicos|+Catholique|+Catholicisme|+Katholisch|+Katholizismus|+Protestantism|+Protestants|+Protestantes|+Protestantismo|+Orthodox Church|+Iglesia ortodoxa|+Evangelicals|+Evangélicos|+Jehovah’s Witnesses|+Testigos de Jehová',
  Judaism: 'Jewish|Jews|Jew|Judío|Judíos|Judeu|Judeus|Juif|Juifs|Jüdisch|Juden', Hinduism: 'Hindu|Hindus|Hindú|Hindou|Hindous|Sanatana Dharma', Buddhism: 'Buddhist|Buddhists|Budista|Budistas|Bouddhiste|Bouddhistes|Buddhisten', Sikhism: 'Sikh|Sikhs|Sij', 'Latter-day Saints': 'Mormon|Mormons|Mormonism|LDS|Mormón|Mormones|Mormonismo', Daoism: 'Taoism|Taoist|Taoísta', Zoroastrianism: 'Zoroastrian|Parsee|Parsi|Mazdaism',
  Shinto: 'Shintoism|Sintoísmo|Shintoist', Jainism: 'Jain|Jains|Jainista',
  // Buildings, monuments and heritage.
  'Statue of Liberty': 'Lady Liberty', 'Big Ben': 'Elizabeth Tower', Colosseum: 'Coliseum|Flavian Amphitheatre|Coliseo romano', 'Great Pyramid of Giza': 'Pyramids|The Pyramids|Pyramids of Giza|Pyramid of Cheops|Pyramid of Khufu|Pirámides|Pirámides de Guiza|Keops', 'The Great Sphinx': 'Sphinx|Sphinx of Giza|Esfinge', 'Acropolis of Athens': 'Acropolis|Acrópolis',
  'Al-Masjid Al-Haram': 'Great Mosque of Mecca|Kaaba|Gran Mezquita', 'Basilica and Expiatory Church of the Holy Family': 'Sagrada Familia', "St. Peter's Basilica": 'St Peter’s|Saint Peter’s Basilica|San Pedro del Vaticano', 'Sultan Ahmed Mosque': 'Blue Mosque|Mezquita Azul', 'Hagia Sophia': 'Saint Sophia|Santa Sofía|Aya Sofya', 'Notre-Dame de Paris': 'Notre Dame',
  'Willis Tower': 'Sears Tower', 'Beijing National Stadium': 'Bird’s Nest|Nido de Pájaro', 'Stari Most': 'Old Bridge of Mostar|Mostar bridge', "Castel Sant'Angelo": 'Mausoleum of Hadrian', 'Petronas Towers': 'KL twin towers', 'Burj Khalifa': 'Burj Dubai', 'Neuschwanstein Castle': 'Castillo del Rey Loco', 'Leaning Tower of Pisa': 'Tower of Pisa|Pisa tower', "St. Basil's Cathedral": 'Saint Basil’s', 'Palace of Versailles': 'Château de Versailles',
  'Rapa Nui National Park': 'Easter Island|Isla de Pascua|Easter Island heads', 'Historic Sanctuary of Machu Picchu': 'Machu Pichu', 'The Great Wall': 'Great Wall of China|Gran Muralla China', 'Kremlin and Red Square, Moscow': 'Kremlin', 'Stonehenge, Avebury and Associated Sites': 'Stone Henge',
  // Works of art.
  'Mona Lisa': 'La Gioconda|Gioconda|La Joconde', 'The Starry Night': 'Starry Night|Noche estrellada', 'Las Meninas': 'The Maids of Honour|Ladies in Waiting', 'The Last Supper': 'Last Supper|Última Cena', 'Girl with a Pearl Earring': 'Pearl earring',
  // Animals and breeds.
  Orca: 'Killer whale|Ballena asesina', Cougar: 'Puma|Mountain lion|Panther|León de montaña', 'Giant panda': 'Panda|Panda bear|Oso panda', 'German Shepherd Dog': 'Alsatian|Pastor alemán|Police dog', Dachshund: 'Sausage dog|Wiener dog|Perro salchicha|Teckel',
  'Yorkshire Terrier': 'Yorkie', 'French Bulldog': 'Frenchie|Bouledogue français', 'Labrador Retriever': 'Labrador|Lab', Dobermann: 'Doberman|Doberman Pinscher', 'Border Collie': 'Sheepdog', 'Staffordshire Bull Terrier': 'Staffie|Staffy', 'Holstein Friesian': 'Holstein|Friesian|Frisona',
  // People.
  Pelé: 'Edson Arantes do Nascimento', 'Che Guevara': 'Ernesto Guevara', Muhammad: 'Mohammed|Mohamed|Mahoma|The Prophet', 'Christopher Columbus': 'Cristóbal Colón|Cristoforo Colombo|Colón', 'Leonardo da Vinci': 'Da Vinci', 'Mahatma Gandhi': 'Mohandas Gandhi',
};

export type AliasKind = 'country' | 'city' | 'lang' | 'money' | 'org' | 'name';
export interface AliasHit { score: number; name: string; how: 'same' | 'old' | 'part' }
export const ALIASES: Record<AliasKind, Record<string, string>> = { country: COUNTRIES, city: CITIES, lang: LANGUAGES, money: MONEY, org: GROUPS, name: NAMES };

/** Another name against what was typed. Short ones (UK, LA, the EU) only whole; none from the middle of a name. */
export function aliasScore(name: string, q: string, score: (n: string) => number): number {
  const s = score(name);
  if (s === 100) return 100;
  const bare = name.replace(/[.\s’']/g, '');
  if (bare.length <= 4) return fold(bare) === fold(q.replace(/[.\s’']/g, '')) ? 100 : 0;
  return s >= 45 && q.trim().length >= 3 ? s : 0;
}

export type Found = Record<AliasKind, Map<string, AliasHit>>;
/** What was typed against every other name at once: by kind and what it names, the best that matches. */
export function findAliases(raw: string, score: (n: string) => number = matcher(raw)): Found {
  const found: Found = { country: new Map(), city: new Map(), lang: new Map(), money: new Map(), org: new Map(), name: new Map() };
  for (const [kind, table] of Object.entries(ALIASES)) {
    for (const [target, list] of Object.entries(table)) {
      for (const a of list.split('|')) {
        if (!a) continue;
        const how = a[0] === '*' ? 'old' : a[0] === '+' ? 'part' : 'same', name = how === 'same' ? a : a.slice(1);
        let s = aliasScore(name, raw, score);
        const m = found[kind as AliasKind];
        // A former name counts from its start only, and less until it is whole ("Holland" is not New Holland, Australia).
        if (how === 'old' && s < 80) continue;
        if (how === 'old' && s < 100) s -= 20;
        if (s && s > (m.get(target)?.score ?? 0)) m.set(target, { score: s, name, how });
      }
    }
  }
  return found;
}
