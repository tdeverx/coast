// Three universes in the shape one page can show. Titles, dates, orders and importance follow Watch Order
// (watchlist.wxlter.dev) where it has them. Written by hand: colours, crossings, "set in", and Marvel from May 2025 on.
//
// name | kind | out | strand | part | place in the story | set in | importance | scene | low mid high light | people | crosses into
// kind: f film, s series, p special.  importance: e essential, r recommended, o optional, k skippable.  people: how many, c for a cape
const marvel = `
X-Men|f|2000-07-12|xmen|mutants|4.6|2003|r|8|2a4a7a 18305e 060a1c 8fc7ff|3c
Spider-Man|f|2002-05-01|raimi|spider|4.8|2002|e|0|c23a3a 5a2148 101840 ffb070|0
X2|f|2003-04-24|xmen|mutants|4.7|2005|r|5|3a5a80 1a3352 060d1e bfe4ff|4c
Fantastic Four|f|2005-06-29|fox4|early|4.95|2005|o|7|3d6fd0 27407f 0a1230 9fd4ff|4
Spider-Man 2|f|2004-06-25|raimi|spider|4.9|2004|e|12|e08a4a 8a3a4a 1a1c44 ffd38a|0
Blade|f|1998-08-21|blade|early|4.5|1998|r|9|8a1024 3a0a1c 08040a ff4a4a|1c
Blade II|f|2002-03-21|blade|early|4.55|2002|o|12|3a5a48 14302a 050c0c ff5a40|1c
Blade: Trinity|f|2004-12-08|blade|early|4.57|2004|k|0|5a2a4a 2a1430 08060f ff6a5a|3c
X-Men: The Last Stand|f|2006-05-24|xmen|mutants|4.75|2006|o|10|d8602a 6a2430 14101e ffa04a|5c
Spider-Man 3|f|2007-05-01|raimi|spider|6.4|2007|o|4|2c2c3c 1c1c30 05050c f0f4ff|1
Fantastic Four: Rise of the Silver Surfer|f|2007-06-13|fox4|early|6.5|2007|k|13|8aa0c0 3a5080 080c1c f2f8ff|1
Iron Man|f|2008-04-30|main|p1|7|2010|e|2|e8a050 b04a30 3a1828 ffd070|1
The Incredible Hulk|f|2008-06-12|main|p1|9|2011|o|0|4a9a50 1f5a3a 07180f b8ff80|1
X-Men Origins: Wolverine|f|2009-04-28|xmen|mutants|4.2|1979|k|6|7a8a4a 3a4a30 0c100c ffd090|1
Iron Man 2|f|2010-04-28|main|p1|8|2011|r|14|c84a3a 6a1e2a 14060e 9fe8ff|2
Thor|f|2011-04-21|main|p1|11|2011|r|13|f0b04a 7a4aa0 140c30 ffe0a0|1c
X-Men: First Class|f|2011-05-25|xmen|mutants|4|1962|e|11|3a90a0 1a4a70 06142c f8e08a|4c
Captain America: The First Avenger|f|2011-07-22|main|p1|2|1943|e|5|7a90b0 344a78 0a1024 ffcf8a|1
The Avengers|f|2012-04-25|main|p1|13|2012|e|0|7a98b8 344a70 0c1228 7fd8ff|5c
The Amazing Spider-Man|f|2012-06-23|webb|spider|12|2012|r|0|2a7a9a 1a3a6a 060c24 9ff0e0|0
Iron Man 3|f|2013-04-18|main|p2|16|2012|r|11|4a88a0 2a4468 081020 ffb060|1
The Wolverine|f|2013-07-23|xmen|mutants|14.5|2013|o|9|c03a4a 5a1a3a 0c0818 ff9a8a|1
Thor: The Dark World|f|2013-10-30|main|p2|15|2013|o|3|5a6a8a 2a3048 080a14 ff5a4a|1c
Captain America: The Winter Soldier|f|2014-03-20|main|p2|19|2014|e|12|8a9ab0 3a4a68 0a101c ff7a5a|2
The Amazing Spider-Man 2|f|2014-04-16|webb|spider|18|2014|o|4|3a6ac0 1f3480 060a28 8fd8ff|1
X-Men: Days of Future Past|f|2014-05-15|xmen|mutants|4.1|1973|e|3|7a4a8a 34285e 0a0a1c ffb06a|3c
Guardians of the Galaxy|f|2014-07-30|main|p2|20|2014|e|7|e05aa0 5a34a0 100a30 ffc46a|5
Avengers: Age of Ultron|f|2015-04-22|main|p2|27|2015|e|8|8a9ab0 3a4a60 0a0e18 ff5a50|0
Daredevil|s|2015-04-10|street|street|30|2015|e|0|8a1a24 3a0c18 08040a ff4038|1
Ant-Man|f|2015-07-14|main|p2|28|2015|r|17|d84a3a 6a2030 180a14 ffd0a0|0
Jessica Jones|s|2015-11-20|street|street|31|2015|r|9|7a4ab0 34246a 0a0818 d08aff|1
Deadpool|f|2016-02-09|xmen|mutants|33|2016|r|8|d83030 5a1420 100608 ffe0d0|0
Captain America: Civil War|f|2016-04-27|main|p3|34|2016|e|15|7a8ca8 3f4e6c 10182a ffb080|2
X-Men: Apocalypse|f|2016-05-18|xmen|mutants|4.3|1983|o|10|b07a4a 5a3a5a 14101e 9f8aff|4c
Luke Cage|s|2016-09-30|street|street|33.5|2016|r|0|e0a030 7a4a20 140e0a ffd050|1
Doctor Strange|f|2016-10-25|main|p3|39|2017|r|3|c0602a 4a2a5a 0c0a1e ffa040|1c
Logan|f|2017-02-28|xmen|mutants|99|2029|e|2|d89a5a 8a4a34 2a1618 ffcc90|2
Iron Fist|s|2017-03-17|street|street|40|2017|k|5|5a8a7a 2a4a50 0a1418 ffd84a|1
Guardians of the Galaxy Vol. 2|f|2017-04-25|main|p3|21|2014|r|1|f07a50 9a3a90 1a0c34 ffd080|5
Spider-Man: Homecoming|f|2017-07-05|main|p3|37|2016|r|15|e0604a 6a4a8a 141c40 ffc080|0
The Defenders|s|2017-08-18|street|street|45|2017|o|12|7a3a5a 34203c 0a0812 ff6a6a|4
Thor: Ragnarok|f|2017-10-02|main|p3|48|2017|r|9|e04a90 4a3ac0 0c0a30 6af0e0|2c
The Punisher|s|2017-11-17|street|street|46|2017|o|6|4a4a50 24242c 08080a f0f0f0|1
Black Panther|f|2018-02-13|main|p3|36|2016|r|12|7a4ac0 34247a 0c0a24 c08aff|1
Avengers: Infinity War|f|2018-04-25|main|p3|52|2018|e|1|c06a4a 6a3a7a 140a24 ffb050|5c
Deadpool 2|f|2018-05-10|xmen|mutants|50|2018|o|10|c84a2a 5a2030 120a10 ffb060|3
Ant-Man and the Wasp|f|2018-07-04|main|p3|51|2018|o|17|3a9ab0 1f5080 08142c ffd070|0
Venom|f|2018-09-28|sony|spider|50.5|2018|r|17|2a2a34 14141e 040408 e8f0ff|0
Spider-Man: Into the Spider-Verse|f|2018-12-06|verse|spider|50.8|2018|e|9|f0305a 5a20a0 0a0828 40f0ff|1
Captain Marvel|f|2019-03-06|main|p3|6|1995|r|13|e0803a 3a4aa0 080c28 ffe08a|1
Avengers: Endgame|f|2019-04-24|main|p3|53|2023|e|3|8a4a7a 3a2a5a 0c0a1c ffa858|5c
Dark Phoenix|f|2019-06-05|xmen|mutants|4.4|1992|k|10|e06a2a 7a2a3a 180a14 ffc070|1
Spider-Man: Far From Home|f|2019-06-28|main|p3|62|2024|r|11|3aa090 1f5a78 081a30 b0ffb0|0
WandaVision|s|2021-01-15|main|p4|57|2023|r|14|c03050 5a1c40 12081c ff8a9a|2
The Falcon and the Winter Soldier|s|2021-03-19|main|p4|59|2024|r|15|8aa0c0 4a5a80 121a2c ffb07a|2
Loki|s|2021-06-09|main|p4|54|2012|e|16|e08a3a 4a7a4a 0c1410 ffc060|0
Black Widow|f|2021-07-07|main|p4|35|2016|o|5|b05a5a 4a3a4a 100c14 ffb0a0|2
What If...?|s|2021-08-11|main|p4|55|2023|o|8|6a50d0 2f3a9a 0a0c2c a0e0ff|0
Shang-Chi and the Legend of the Ten Rings|f|2021-09-01|main|p4|58|2024|r|14|d85a3a 2f6a70 0a1820 ffc85a|1
Venom: Let There Be Carnage|f|2021-09-30|sony|spider|61|2021|o|10|c02a2a 4a1018 0c0406 ff6a4a|2|main
Eternals|f|2021-11-03|main|p4|63|2024|o|1|c89a5a 5a5a7a 101424 ffe0a0|5
Hawkeye|s|2021-11-24|main|p4|66|2024|r|0|7a5ab0 3a3470 0c0c24 ffc0e0|2|street
Spider-Man: No Way Home|f|2021-12-15|main|p4|64|2024|e|3|c03a4a 3a3470 0c0c24 ffa850|3|raimi webb sony street
Moon Knight|s|2022-03-30|main|p4|67|2025|o|12|b8a888 4a5070 0e1220 f8f4e0|1c
Morbius|f|2022-03-30|sony|spider|65.5|2022|k|11|5a4a8a 2a2850 08081a d0a0ff|1|main
Doctor Strange in the Multiverse of Madness|f|2022-05-04|main|p4|65|2024|r|8|b03050 4a2a7a 100820 ffa070|1c
Ms. Marvel|s|2022-06-08|main|p4|71|2025|r|9|f0a040 a040a0 140c38 60e0ff|1
Thor: Love and Thunder|f|2022-07-06|main|p4|72|2025|o|4|e070a0 5a40b0 100c34 ffe080|2c
She-Hulk: Attorney at Law|s|2022-08-18|main|p4|70|2025|o|0|60a860 5a4a80 101424 ffc0a0|1|street
Werewolf by Night|p|2022-09-25|main|p4|74|2025|o|6|9a9a9a 4a4a4a 0c0c0c ff5040|1
Black Panther: Wakanda Forever|f|2022-11-09|main|p4|68|2025|r|11|2a80a0 1f4078 060f28 ffc070|1
The Guardians of the Galaxy Holiday Special|p|2022-11-24|main|p4|75|2025|o|5|3a90a0 c0404a 0c1428 ffb060|5
Ant-Man and the Wasp: Quantumania|f|2023-02-15|main|p5|76|2025|r|17|e06a3a 6a2a8a 100a30 ffa050|3
Guardians of the Galaxy Vol. 3|f|2023-05-03|main|p5|77|2026|r|7|f08050 3a60b0 0c1230 ffd890|5
Spider-Man: Across the Spider-Verse|f|2023-05-31|verse|spider|77.5|2019|e|16|f04080 4050e0 0c0a30 60f0ff|0|main raimi webb
Secret Invasion|s|2023-06-21|main|p5|78|2026|o|15|5a7a60 2f4448 0a1214 b0e090|1
Loki Season 2|s|2023-10-05|main|p5|80|2012|e|16|50b060 3a5a4a 08140e d0ff90|1c
The Marvels|f|2023-11-08|main|p5|79|2026|r|1|e0803a 4a50b0 0c1030 ffd070|3|xmen
Echo|s|2024-01-09|main|p5|69|2025|o|2|c06a3a 7a3040 1c0f18 ffb070|1|street
Madame Web|f|2024-02-13|sony|spider|5.5|2003|k|16|b03a4a 4a2050 100814 ff9a8a|1
X-Men '97|s|2024-03-20|xmen|mutants|5.6|1997|e|13|f0c030 3050c0 0a0c30 fff080|5c
Deadpool & Wolverine|f|2024-07-24|main|p5|82|2024|r|2|e0a050 b04030 2a1420 ffe0a0|2|xmen fox4 blade
Agatha All Along|s|2024-09-18|main|p5|83|2026|o|6|7a4ab0 3a4a5a 0c0c1c d090ff|4c
Venom: The Last Dance|f|2024-10-22|sony|spider|83.5|2024|o|2|7a5a5a 3a2a3a 0c0a12 d8e0ff|1
Kraven the Hunter|f|2024-12-11|sony|spider|84.5|2024|k|6|b0803a 5a4a2a 100e0a ffd080|1
Captain America: Brave New World|f|2025-02-12|main|p5|86|2027|r|10|d04a3a 5a3040 140c18 ffb0a0|1
Daredevil: Born Again|s|2025-03-04|main|p5|85|2026|r|12|b02a30 4a1420 0c060c ff6050|1|street
Thunderbolts*|f|2025-04-30|main|p5|87|2027|r|0|8a7a5a 3a3a40 0a0a0e ffe0a8|5
Ironheart|s|2025-06-24|main|p5|88|2027|o|14|d05a7a 5a2a6a 10081c ffc070|1
The Fantastic Four: First Steps|f|2025-07-23|main|p6|89|1964|e|1|50a0d0 2a5090 0a1430 ffc080|4
Wonder Man|s|2026-01-27|main|p6|90|2027|o|9|d04050 5a30a0 100a28 ffc0a0|1
Spider-Man: Brand New Day|f|2026-07-31|main|p6|92|2028|e|0|e06a50 5a4a90 101838 ffd0a0|1|street
VisionQuest|s|2026-10-14|main|p6|93|2028|r|8|e8f0f0 6a8a9a 101c28 ffe070|1c
Avengers: Doomsday|f|2026-12-18|main|p6|95|2028|e|4|50a060 2a4a40 060e0c a0ffb0|5c|xmen
Avengers: Secret Wars|f|2027-12-17|main|p6|97|2029|e|8|c0a040 4a4a7a 0c0c20 fff0b0|5c|`;
const dc = `
Superman|f|1978-12-14|reeve||1|1978|r|15|e0a070 5a7ab0 18284a fff0c0|1c
Superman II|f|1980-12-04|reeve||2|1980|r|13|5a80c0 2a4080 080e24 e0f0ff|1c
Superman III|f|1983-06-17|reeve||3|1983|k|14|5a9a60 2a4a60 08141c d0ff90|1c
Superman IV: The Quest for Peace|f|1987-07-24|reeve||4|1987|k|1|e08040 4a5090 0c1028 ffd070|1c
Batman|f|1989-06-21|burton||5|1989|r|12|6a5a8a 2c2c50 08081a ffd060|1c
Batman Returns|f|1992-06-19|burton||6|1992|r|5|6a8ab0 2a3a60 080c1c d0e8ff|1c
Batman Forever|f|1995-06-16|burton||7|1995|o|9|60d050 8a30b0 100830 c0ff60|2c
Batman & Robin|f|1997-06-20|burton||8|1997|k|8|50b0e0 3050b0 081030 d0f8ff|3c
Batman Begins|f|2005-06-10|nolan||9|2005|e|0|c0803a 6a4028 14100e ffc070|1c
Superman Returns|f|2006-06-28|reeve||4.5|2006|o|15|6a90c0 3a5080 0c1830 ffe0b0|1c
The Dark Knight|f|2008-07-16|nolan||10|2008|e|0|4a6a90 24344c 060a14 b0d0ff|1c
The Dark Knight Rises|f|2012-07-17|nolan||11|2016|e|10|b06a3a 4a3a40 0c0c14 ffb060|1c
Arrow|s|2012-10-10|arrow||12|2012|r|6|4a9a50 24503c 08140e b0ff90|1
Man of Steel|f|2013-06-12|dceu||13|2013|r|4|7a90a8 3a4c68 0a101c d8ecff|1c
The Flash|s|2014-10-07|arrow||14|2014|r|13|e05030 7a2030 180a14 ffd850|1
Supergirl|s|2015-10-26|arrow||15|2015|o|15|d05060 4a60a8 101c3c ffd0a0|1c
Legends of Tomorrow|s|2016-01-21|arrow||16|2016|o|3|50a0a0 3a4a8a 0a1028 ffb850|5c
Batman v Superman: Dawn of Justice|f|2016-03-23|dceu||17|2015|r|4|6a7080 2c3240 080a10 ff9070|2c
Suicide Squad|f|2016-08-03|dceu||18|2016|o|9|e040a0 40b080 0c0c28 c0ff60|5
Wonder Woman|f|2017-05-30|dceu||12.5|1918|r|10|c8703a 4a5a78 101624 ffc870|1c
Justice League|f|2017-11-15|dceu||19|2017|o|14|b04038 4a3040 100a10 ff8060|5c
Black Lightning|s|2018-01-16|arrow||19.5|2018|o|4|4060d0 2a2a80 080a24 90c0ff|1
Aquaman|f|2018-12-07|dceu||20|2018|o|11|30b0a8 1f6090 061830 ffd870|1
Shazam!|f|2019-03-29|dceu||21|2019|o|4|c04040 5a3070 100a24 ffe070|1c
Joker|f|2019-10-01|joker||9.5|1981|r|0|c07a40 4a6a60 10181a ffc080|1
Batwoman|s|2019-10-06|arrow||21.5|2019|o|12|c03040 40243c 0c0812 ff7060|1c
Crisis on Infinite Earths|p|2019-12-08|arrow||22|2019|e|3|c04a50 4a2a80 0c0824 ff8a60|5c|dceu burton reeve
Birds of Prey|f|2020-02-05|dceu||22.5|2020|o|9|f060a0 60a0d0 140c30 ffe060|5
Wonder Woman 1984|f|2020-12-16|dceu||12.7|1984|k|15|f0b050 b05a80 2a2450 fff0a0|1
Superman & Lois|s|2021-02-23|arrow||23|2021|r|2|e0a060 7a5a78 1c1c3c ffe0a0|2c
Zack Snyder's Justice League|f|2021-03-18|dceu||19.2|2017|r|14|8a9098 3c424c 0a0c10 e0e8f0|5c
The Suicide Squad|f|2021-07-28|dceu||23.5|2021|r|11|e07050 3a8090 0c1c30 ffd060|5
Peacemaker|s|2022-01-13|dcu||24|2022|r|15|e08050 5a6090 14203c ffd0a0|1|dceu
The Batman|f|2022-03-01|reeves||25|2022|e|12|b03028 3c1c20 0a0608 ff6040|1c
Black Adam|f|2022-10-19|dceu||26|2022|k|2|c89040 6a4a48 18141c ffe080|1c
Shazam! Fury of the Gods|f|2023-03-15|dceu||27|2023|k|6|d08040 505a80 101428 ffd060|5c
The Flash|f|2023-06-13|dceu||28|2023|o|16|e04030 5030a0 0c0828 ffc060|1|burton reeve
Blue Beetle|f|2023-08-16|dcu||28.5|2023|o|9|30a0e0 7030b0 0a0c34 60e0ff|1
Aquaman and the Lost Kingdom|f|2023-12-20|dceu||29|2023|k|11|50a080 205a60 061820 b0ffb0|2
The Penguin|s|2024-09-19|reeves||25.5|2022|r|0|a0703a 40343c 0c0a10 ffb860|1
Joker: Folie à Deux|f|2024-10-01|joker||9.7|1983|o|14|c04a50 3a5080 0a1024 ffd0a0|2
Creature Commandos|s|2024-12-05|dcu||30|2024|o|5|60a070 4a4a70 0c1020 c0ff90|5
Superman|f|2025-07-09|dcu||31|2025|e|5|60a0d0 3060a8 0c1c40 fff0c0|1c
Supergirl|f|2026-06-24|dcu||33|2026|r|1|e06a50 7a50b0 100c30 ffd090|1c
Lanterns|s|2026-08-16|dcu||34|2026|r|6|50c070 2a6050 081810 b0ffa0|2
Clayface|f|2026-10-21|dcu||34.5|2026|o|17|a07050 503438 100a0c ffc0a0|0
Man of Tomorrow|f|2027-07-07|dcu||36|2027|e|14|60b0e0 4a6090 0c1834 c0ffb0|2c
The Batman: Part II|f|2028-02-17|reeves||35|2023|e|5|5a6a80 2a3040 080a10 ff8060|1c`;
const wars = `
Star Wars|f|1977-05-25|saga|empire|20|0 BBY|e|2|f0b060 c06a50 3a2a50 fff0c0|1c
The Empire Strikes Back|f|1980-05-20|saga|empire|21|3 ABY|e|5|90b8e0 3a5a90 0a1430 80c0ff|1c
Return of the Jedi|f|1983-05-25|saga|empire|22|4 ABY|e|6|60a060 2a5a48 081812 a0ffa0|1c
Episode I: The Phantom Menace|f|1999-05-19|saga|republic|2|32 BBY|r|0|e0a870 a06858 3c2c40 ffe0a8|2c
Episode II: Attack of the Clones|f|2002-05-15|saga|republic|5|22 BBY|r|10|d87840 804038 201420 ffb060|2c
Episode III: Revenge of the Sith|f|2005-05-17|saga|republic|8|19 BBY|e|10|e04a20 701c18 140808 ffa040|2c
The Clone Wars|f|2008-08-05|drawn|republic|6|22 BBY|o|14|5080c0 304878 0a1228 ffc070|3
The Clone Wars Series|s|2008-10-03|drawn|republic|7|22 BBY|r|12|e08050 40507a 0e1428 80c0ff|5c
Rebels|s|2014-10-13|drawn|empire|16|5 BBY|r|15|e09050 7060a0 202850 ffe0a0|5
The Force Awakens|f|2015-12-15|saga|order|40|34 ABY|e|6|80a0d0 304070 0a1028 ff5a50|1c
Rogue One|f|2016-12-14|alone|empire|19|0 BBY|r|11|50b0b0 306080 0c1c34 ffe0a0|5|drawn saga
The Last Jedi|f|2017-12-13|saga|order|41|34 ABY|e|2|e0e0e0 b04040 2a1420 fff0f0|1c
Solo|f|2018-05-15|alone|empire|13|10 BBY|o|13|e0a040 5a5a70 10141e ffd880|2|drawn
Resistance|s|2018-10-07|drawn|order|39|34 ABY|k|15|60b0d0 5080b0 1c3058 ffc080|2
The Mandalorian|s|2019-11-12|live|new|30|9 ABY|r|2|d0a070 806050 2a2430 ffe0b0|1c|drawn
The Rise of Skywalker|f|2019-12-18|saga|order|42|35 ABY|e|4|5070c0 283468 080c20 a0c8ff|1c
The Bad Batch|s|2021-05-04|drawn|empire|9|19 BBY|o|11|4090a0 2a4a68 0a1828 ffb070|5
The Book of Boba Fett|s|2021-12-29|live|new|31|9 ABY|o|2|e09848 a05840 40242c ffd890|1c
Obi-Wan Kenobi|s|2022-05-26|live|empire|12|9 BBY|o|2|d88858 704858 241a34 90d0ff|1c|saga
Andor|s|2022-09-21|live|empire|15|5 BBY|r|0|b8a898 606878 1a2030 ffd0a0|1
Tales of the Jedi|s|2022-10-26|drawn|republic|3|40 BBY|o|6|70b080 3a6068 101c28 ffe8a0|1c
Ahsoka|s|2023-08-22|live|new|33|9 ABY|o|16|e0e0f0 6070a0 101830 ffc080|1c|drawn
Tales of the Empire|s|2024-05-04|drawn|empire|10|19 BBY|o|6|a03838 403040 0c0a14 ff7060|1c
The Acolyte|s|2024-06-04|live|republic|1|132 BBY|o|6|6a8a60 34484a 0c1418 ff6a90|2c
Skeleton Crew|s|2024-12-02|live|new|32|9 ABY|o|7|e09060 4060a0 0c1430 ffe0a0|4
Tales of the Underworld|s|2025-05-04|drawn|empire|11|19 BBY|o|9|d05080 4a3080 0c0a28 60e0e0|1
Maul: Shadow Lord|s|2026-04-06|drawn|empire|14|18 BBY|o|10|c02820 4a1018 0c0406 ff5038|1c
The Mandalorian and Grogu|f|2026-05-20|alone|new|34|10 ABY|r|5|80b0d0 40608a 101c34 ffd090|1c|live
Starfighter|f|2027-05-26|alone|order|44|40 ABY|r|13|60a0e0 3050a0 080e2c fff0d0|1`;

export const slug = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const kinds = { f: 'film', s: 'series', p: 'special' }, weights = { e: 'essential', r: 'recommended', o: 'optional', k: 'skippable' };
const read = (un, text) => text.trim().split('\n').map(line => {
  const [name, k, out, strand, part, story, set, w, scene, colours, people, touches] = line.split('|');
  return { id: `${un}-${slug(name)}-${out.slice(0, 4)}`, name, kind: kinds[k], out, strand, part: part || strand, story: +story, set, weight: weights[w], scene: +scene, colours: colours.split(' '), crowd: parseInt(people) || 0, cape: /c/.test(people), touches: touches ? touches.trim().split(' ') : [] };
}).sort((a, b) => a.out < b.out ? -1 : 1);
export const idOf = (_un, t) => t.id;
const S = (id, name, hue) => ({ id, name, hue });
export const universes = [
  { id: 'marvel', name: 'Marvel', tint: '#e0484e', colour: '#ed1d24', star: 'Avengers: Doomsday', story: 'Six phases, nine universes, and the places they run into each other.', partWord: 'Phases', titles: read('marvel', marvel),
    strands: [S('main', 'Main universe', '#ff5a5f'), S('street', 'Street level', '#ff9a4d'), S('raimi', 'Raimi’s Spider-Man', '#ffd25e'), S('webb', 'Webb’s Spider-Man', '#8fe070'), S('sony', 'Sony’s Spider-Man', '#4fd8b4'), S('verse', 'Spider-Verse', '#4cc4ff'), S('xmen', 'X-Men', '#7f9bff'), S('fox4', 'Fox’s Fantastic Four', '#b88aff'), S('blade', 'Blade', '#ff7fc0')],
    parts: [['p1', 'Phase One', 'Avengers'], ['p2', 'Phase Two', 'Avengers'], ['p3', 'Phase Three', 'Avengers'], ['p4', 'Phase Four', 'Avengers'], ['p5', 'Phase Five', 'Avengers'], ['p6', 'Phase Six', 'Avengers'], ['street', 'Street level'], ['spider', 'Spider-Men'], ['mutants', 'Mutants'], ['early', 'Before it all']],
    routes: [['Get ready for Secret Wars', 'Avengers: Infinity War;Avengers: Endgame;Loki;Spider-Man: No Way Home;Doctor Strange in the Multiverse of Madness;Loki Season 2;Deadpool & Wolverine;Thunderbolts*;The Fantastic Four: First Steps;Avengers: Doomsday;Avengers: Secret Wars'], ['Spider-Man', 'Spider-Man;Spider-Man 2;Spider-Man 3;The Amazing Spider-Man;The Amazing Spider-Man 2;Spider-Man: Homecoming;Spider-Man: Far From Home;Spider-Man: No Way Home;Spider-Man: Into the Spider-Verse;Spider-Man: Across the Spider-Verse;Spider-Man: Brand New Day'], ['Wolverine', 'X-Men;X2;X-Men: The Last Stand;X-Men Origins: Wolverine;The Wolverine;X-Men: Days of Future Past;Logan;Deadpool & Wolverine'], ['Street level', 'Daredevil;Jessica Jones;Luke Cage;Iron Fist;The Defenders;The Punisher;Hawkeye;Echo;Daredevil: Born Again'], ['Multiverse', 'Loki;What If...?;Spider-Man: No Way Home;Doctor Strange in the Multiverse of Madness;Spider-Man: Across the Spider-Verse;Loki Season 2;Deadpool & Wolverine;Avengers: Doomsday'], ['Thor', 'Thor;The Avengers;Thor: The Dark World;Avengers: Age of Ultron;Thor: Ragnarok;Avengers: Infinity War;Avengers: Endgame;Thor: Love and Thunder'], ['Black Panther', 'Captain America: Civil War;Black Panther;Avengers: Infinity War;Avengers: Endgame;Black Panther: Wakanda Forever'], ['Scarlet Witch', 'Avengers: Age of Ultron;Captain America: Civil War;Avengers: Infinity War;WandaVision;Doctor Strange in the Multiverse of Madness;Agatha All Along;VisionQuest']],
    until: '2023-03-01', unseen: 'Eternals;Moon Knight;She-Hulk: Attorney at Law;Werewolf by Night;The Defenders;Iron Fist;The Punisher;Luke Cage;Blade II;Blade: Trinity;Morbius;Fantastic Four: Rise of the Silver Surfer;Dark Phoenix;X-Men: Apocalypse;Venom: Let There Be Carnage;Black Widow;Thor: Love and Thunder', plus: 'Spider-Man: Across the Spider-Verse;Deadpool & Wolverine;Guardians of the Galaxy Vol. 3', missing: 'Blade: Trinity;Morbius;Madame Web;Kraven the Hunter;Iron Fist;VisionQuest', friends: { mira: 'Loki Season 2', joss: 'Thunderbolts*', devi: 'Avengers: Endgame', oskar: 'Daredevil', wren: 'The Avengers' } },
  { id: 'dc', name: 'DC', tint: '#3f8cff', colour: '#007fc2', star: 'Superman@2025', story: 'Eight takes on the same heroes, and the two nights they all met.', partWord: 'Universes', titles: read('dc', dc),
    strands: [S('dcu', 'DCU', '#4da3ff'), S('reeves', 'Reeves’ Batman', '#ff6a5a'), S('dceu', 'Snyderverse', '#b3a4ff'), S('arrow', 'Arrowverse', '#7fe08a'), S('joker', 'Phillips’ Joker', '#ffb04d'), S('nolan', 'Nolan’s Batman', '#7fc8e8'), S('burton', 'Burton’s Batman', '#ffe05e'), S('reeve', 'Reeve’s Superman', '#ff8fb0')],
    parts: [['dcu', 'DCU'], ['reeves', 'Reeves’ Batman'], ['dceu', 'Snyderverse'], ['arrow', 'Arrowverse'], ['joker', 'Phillips’ Joker'], ['nolan', 'Nolan’s Batman'], ['burton', 'Burton’s Batman'], ['reeve', 'Reeve’s Superman']],
    routes: [['Get ready for Man of Tomorrow', 'Superman@2025;Peacemaker;Supergirl@2026;Man of Tomorrow'], ['Get ready for The Batman: Part II', 'The Batman;The Penguin;The Batman: Part II'], ['Batman on film', 'Batman;Batman Returns;Batman Forever;Batman & Robin;Batman Begins;The Dark Knight;The Dark Knight Rises;Batman v Superman: Dawn of Justice;Justice League;The Batman;The Batman: Part II'], ['Superman on film', 'Superman@1978;Superman II;Superman III;Superman IV: The Quest for Peace;Superman Returns;Man of Steel;Batman v Superman: Dawn of Justice;Superman@2025;Man of Tomorrow'], ['The Snyderverse', 'Man of Steel;Batman v Superman: Dawn of Justice;Suicide Squad;Wonder Woman;Zack Snyder\'s Justice League;Aquaman;The Flash@2023']],
    until: '2013-01-01', unseen: 'Superman III;Superman IV: The Quest for Peace;Batman & Robin;Arrow;Superman Returns', plus: 'Superman@2025;The Batman;The Penguin;Man of Steel;Joker;Creature Commandos;Wonder Woman', missing: 'Black Lightning;Batwoman;Superman IV: The Quest for Peace;Joker: Folie à Deux;Clayface', friends: { mira: 'The Penguin', joss: 'Superman@2025', devi: 'The Dark Knight', ana: 'Crisis on Infinite Earths' } },
  { id: 'star-wars', name: 'Star Wars', tint: '#f0b45a', colour: '#ffe81f', star: 'Star Wars', story: 'One long story told out of order, from the High Republic to what comes after.', partWord: 'Eras', titles: read('star-wars', wars),
    strands: [S('saga', 'The saga', '#ffd76a'), S('alone', 'Stories', '#ff8a6a'), S('live', 'Live action', '#6ad0ff'), S('drawn', 'Animation', '#9be27a')],
    parts: [['republic', 'The Republic'], ['empire', 'The Empire'], ['new', 'The New Republic'], ['order', 'The First Order']],
    routes: [['Get ready for Ahsoka', 'The Clone Wars Series;Rebels;The Mandalorian;Ahsoka'], ['The Rebellion is born', 'Andor;Rebels;Rogue One;Star Wars'], ['The Mandoverse', 'The Mandalorian;The Book of Boba Fett;Ahsoka;Skeleton Crew;The Mandalorian and Grogu'], ['Obi-Wan Kenobi', 'Episode I: The Phantom Menace;Episode II: Attack of the Clones;Episode III: Revenge of the Sith;Obi-Wan Kenobi;Rebels;Star Wars'], ['Machete order', 'Star Wars;The Empire Strikes Back;Episode II: Attack of the Clones;Episode III: Revenge of the Sith;Return of the Jedi']],
    until: '2006-01-01', unseen: '', plus: 'Rogue One;The Mandalorian;The Force Awakens;The Last Jedi;Andor', missing: 'Resistance;The Clone Wars;The Acolyte', friends: { mira: 'Andor', joss: 'Rebels', ana: 'The Empire Strikes Back', theo: 'The Mandalorian and Grogu' } }
];
