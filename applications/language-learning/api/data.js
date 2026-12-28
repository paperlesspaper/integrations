import { displayDate } from "../../_shared/display-time.js";

const targetLanguages = {
  "Brazilian Portuguese": {
    code: "pt-BR",
    nativeName: "Português brasileiro",
    entries: [
      e("saudade", "sow-DAH-jee", "noun", "longing; missing someone", "Sehnsucht; jemanden vermissen", "Sinto saudade da minha cidade.", "I miss my city.", "Ich vermisse meine Stadt.", "A tender word for absence that still feels close.", "Ein zartes Wort für Abwesenheit, die sich noch nah anfühlt.", "A2", "feeling"),
      e("cafuné", "kah-foo-NEH", "noun", "gentle head caress", "sanftes Streicheln am Kopf", "Ela fez cafuné no filho.", "She gently stroked her son's head.", "Sie streichelte ihrem Sohn sanft den Kopf.", "A compact word for a very specific kind gesture.", "Ein kompaktes Wort für eine sehr bestimmte liebevolle Geste.", "B1", "care"),
      e("amanhã", "ah-mah-NYAH", "adverb", "tomorrow", "morgen", "Amanhã eu começo cedo.", "Tomorrow I start early.", "Morgen fange ich früh an.", "The tilde gives the final sound its nasal color.", "Die Tilde gibt dem letzten Laut seinen nasalen Klang.", "A1", "time"),
      e("jeito", "ZHAY-too", "noun", "way; knack; manner", "Art; Trick; Weise", "Sempre existe um jeito.", "There is always a way.", "Es gibt immer einen Weg.", "Often used when someone finds a practical workaround.", "Oft benutzt, wenn jemand eine praktische Lösung findet.", "A2", "everyday"),
      e("devagar", "deh-vah-GAR", "adverb", "slowly", "langsam", "Fale devagar, por favor.", "Please speak slowly.", "Sprich bitte langsam.", "Useful from the first week of learning.", "Schon in der ersten Lernwoche nützlich.", "A1", "pace"),
      e("acolher", "ah-kol-YER", "verb", "to welcome; to shelter", "willkommen heißen; aufnehmen", "A escola acolhe novos alunos.", "The school welcomes new students.", "Die Schule heißt neue Schüler willkommen.", "Think of making space for someone.", "Denk daran, für jemanden Platz zu machen.", "B1", "community")
    ],
  },
  Danish: {
    code: "da",
    nativeName: "Dansk",
    entries: [
      e("hygge", "HOO-guh", "noun", "coziness; warm togetherness", "Gemütlichkeit; warmes Beisammensein", "Vi laver hygge med te.", "We make it cozy with tea.", "Wir machen es uns mit Tee gemütlich.", "It is more of an atmosphere than an object.", "Es ist eher eine Atmosphäre als ein Gegenstand.", "A1", "home"),
      e("smuk", "smook", "adjective", "beautiful", "schön", "Udsigten er smuk i dag.", "The view is beautiful today.", "Die Aussicht ist heute schön.", "Short, soft, and easy to reuse.", "Kurz, weich und leicht wiederzuverwenden.", "A1", "description"),
      e("morgenmad", "MOR-en-math", "noun", "breakfast", "Frühstück", "Morgenmad er klar.", "Breakfast is ready.", "Das Frühstück ist fertig.", "Literally morning food.", "Wörtlich Morgenessen.", "A1", "food"),
      e("rolig", "ROH-lee", "adjective", "calm; quiet", "ruhig", "Hun taler med en rolig stemme.", "She speaks with a calm voice.", "Sie spricht mit ruhiger Stimme.", "A small word for a slower room.", "Ein kleines Wort für einen ruhigeren Raum.", "A2", "mood"),
      e("taknemmelig", "TAK-nem-uh-lee", "adjective", "grateful", "dankbar", "Jeg er taknemmelig for hjælpen.", "I am grateful for the help.", "Ich bin dankbar für die Hilfe.", "Built from thanks plus a feeling of receiving.", "Gebaut aus Dank und dem Gefühl, etwas erhalten zu haben.", "B1", "feeling"),
      e("venlig", "VEN-lee", "adjective", "kind; friendly", "freundlich", "Det var en venlig besked.", "That was a friendly message.", "Das war eine freundliche Nachricht.", "Useful for people, tone, and service.", "Nützlich für Menschen, Tonfall und Service.", "A2", "people")
    ],
  },
  Dutch: {
    code: "nl",
    nativeName: "Nederlands",
    entries: [
      e("gezellig", "khuh-ZEL-ikh", "adjective", "cozy; pleasantly social", "gemütlich; gesellig", "Het café is heel gezellig.", "The cafe is very cozy.", "Das Café ist sehr gemütlich.", "A core Dutch word for comfort with people.", "Ein zentrales niederländisches Wort für Komfort mit Menschen.", "A2", "home"),
      e("uitwaaien", "OWT-vah-yen", "verb", "to clear your head in the wind", "sich im Wind den Kopf frei machen", "Ik ga even uitwaaien op het strand.", "I am going to clear my head on the beach.", "Ich gehe kurz an den Strand, um den Kopf frei zu bekommen.", "Literally to out-blow.", "Wörtlich etwa auswehen.", "B1", "outdoors"),
      e("lekker", "LEK-er", "adjective", "tasty; nice; pleasant", "lecker; angenehm", "Dat is lekker rustig.", "That is pleasantly quiet.", "Das ist angenehm ruhig.", "It stretches beyond food into general enjoyment.", "Es reicht über Essen hinaus bis zu allgemeinem Genuss.", "A1", "everyday"),
      e("fiets", "feets", "noun", "bicycle", "Fahrrad", "Mijn fiets staat buiten.", "My bicycle is outside.", "Mein Fahrrad steht draußen.", "The everyday Dutch transport word.", "Das alltägliche niederländische Verkehrswort.", "A1", "city"),
      e("ochtend", "OKH-tent", "noun", "morning", "Morgen; Vormittag", "Tot morgen ochtend!", "See you tomorrow morning!", "Bis morgen früh!", "The ch sound is gentle but present.", "Der ch-Laut ist weich, aber da.", "A1", "time"),
      e("glimlach", "KHlim-lakh", "noun", "smile", "Lächeln", "Ze gaf een kleine glimlach.", "She gave a small smile.", "Sie schenkte ein kleines Lächeln.", "Glim hints at a little shine.", "Glim erinnert an ein kleines Leuchten.", "A2", "people")
    ],
  },
  English: {
    code: "en",
    nativeName: "English",
    entries: [
      e("serendipity", "seh-ren-DIP-uh-tee", "noun", "happy accident", "glücklicher Zufall", "The meeting was pure serendipity.", "The meeting was a happy accident.", "Das Treffen war ein glücklicher Zufall.", "Use it when luck feels gently arranged.", "Benutze es, wenn Glück fast arrangiert wirkt.", "B2", "feeling"),
      e("wander", "WON-der", "verb", "to walk without a fixed plan", "ohne festen Plan umhergehen", "We wandered through the old streets.", "We walked without a fixed plan.", "Wir gingen ohne festen Plan durch die alten Straßen.", "Different from wonder, though both can happen together.", "Nicht dasselbe wie wonder, auch wenn beides zusammen passieren kann.", "A2", "movement"),
      e("glimmer", "GLIM-er", "noun", "a faint light or sign", "schwaches Licht; kleiner Hinweis", "There was a glimmer of hope.", "There was a small sign of hope.", "Es gab einen kleinen Hoffnungsschimmer.", "A little light, not a floodlight.", "Ein kleines Licht, kein Scheinwerfer.", "B1", "description"),
      e("kindness", "KYND-ness", "noun", "friendly care", "Freundlichkeit; Güte", "Kindness changed the conversation.", "Friendly care changed the conversation.", "Freundlichkeit veränderte das Gespräch.", "A practical word, not only a soft one.", "Ein praktisches Wort, nicht nur ein weiches.", "A2", "people"),
      e("savor", "SAY-ver", "verb", "to enjoy slowly", "langsam genießen", "Savor the first sip.", "Enjoy the first sip slowly.", "Genieße den ersten Schluck langsam.", "Often used for taste, but also for moments.", "Oft für Geschmack, aber auch für Momente.", "B1", "pace"),
      e("brave", "brayv", "adjective", "courageous", "mutig", "That was a brave choice.", "That choice showed courage.", "Das war eine mutige Entscheidung.", "Small brave things still count.", "Auch kleine mutige Dinge zählen.", "A1", "character")
    ],
  },
  French: {
    code: "fr",
    nativeName: "Français",
    entries: [
      e("flâner", "flah-nay", "verb", "to stroll without hurry", "ohne Eile schlendern", "J'aime flâner le dimanche matin.", "I like to stroll on Sunday morning.", "Ich schlendere gern am Sonntagmorgen.", "A beautiful verb for walking with no urgent errand.", "Ein schönes Verb für Gehen ohne dringende Besorgung.", "A2", "movement"),
      e("doucement", "doo-suh-mahn", "adverb", "gently; slowly", "sanft; langsam", "Parle doucement, s'il te plaît.", "Speak gently, please.", "Sprich bitte sanft.", "The word itself moves softly.", "Das Wort bewegt sich selbst ganz weich.", "A1", "pace"),
      e("éclaircie", "ay-klair-see", "noun", "bright break in the weather", "Aufhellung; Wetterlichtung", "Une éclaircie arrive après la pluie.", "A bright break comes after the rain.", "Nach dem Regen kommt eine Aufhellung.", "Think of light opening inside clouds.", "Denk an Licht, das sich in Wolken öffnet.", "B1", "weather"),
      e("retrouver", "ruh-troo-vay", "verb", "to find again; to meet up", "wiederfinden; sich treffen", "On se retrouve à midi.", "We meet up at noon.", "Wir treffen uns um Mittag.", "The re- makes the finding happen again.", "Das re- lässt das Finden noch einmal geschehen.", "A2", "people"),
      e("brouillard", "broo-yar", "noun", "fog", "Nebel", "Le village dort dans le brouillard.", "The village sleeps in the fog.", "Das Dorf schläft im Nebel.", "A misty word with a swallowed middle.", "Ein nebliges Wort mit verschluckter Mitte.", "A2", "weather"),
      e("accueillir", "ah-kuh-yeer", "verb", "to welcome", "willkommen heißen", "Nous accueillons les invités.", "We welcome the guests.", "Wir heißen die Gäste willkommen.", "It carries the idea of receiving someone well.", "Es trägt die Idee, jemanden gut aufzunehmen.", "B1", "community")
    ],
  },
  German: {
    code: "de",
    nativeName: "Deutsch",
    entries: [
      e("Feierabend", "FY-er-ah-bent", "noun", "end of the workday", "end of the workday", "Endlich Feierabend.", "Finally, the workday is over.", "Endlich ist der Arbeitstag vorbei.", "A whole mood in one compound word.", "Eine ganze Stimmung in einem zusammengesetzten Wort.", "A2", "time"),
      e("doch", "dokh", "particle", "actually; after all; yes indeed", "doch; ja; eben", "Komm doch mit.", "Come along after all.", "Komm doch mit.", "Tiny word, many social shades.", "Winziges Wort, viele soziale Schattierungen.", "B1", "everyday"),
      e("gemütlich", "guh-MOOT-likh", "adjective", "cozy; comfortable", "gemütlich", "Das Zimmer ist gemütlich.", "The room is cozy.", "Das Zimmer ist gemütlich.", "Comfort plus atmosphere.", "Komfort plus Atmosphäre.", "A2", "home"),
      e("Fernweh", "FAIRN-vay", "noun", "longing for faraway places", "Sehnsucht nach der Ferne", "Ich habe Fernweh.", "I long to travel far away.", "Ich habe Sehnsucht nach der Ferne.", "The opposite feeling of homesickness.", "Das Gegenstück zu Heimweh.", "B1", "travel"),
      e("leise", "LY-zuh", "adjective", "quiet; soft", "leise", "Die Musik ist leise.", "The music is quiet.", "Die Musik ist leise.", "Useful for sound, voice, and small movements.", "Nützlich für Geräusch, Stimme und kleine Bewegungen.", "A1", "sound"),
      e("Vorfreude", "FOR-froy-duh", "noun", "happy anticipation", "freudige Erwartung", "Vorfreude ist die schönste Freude.", "Anticipation is the loveliest joy.", "Vorfreude ist die schönste Freude.", "Joy before the thing arrives.", "Freude, bevor die Sache ankommt.", "B1", "feeling")
    ],
  },
  Greek: {
    code: "el",
    nativeName: "Ελληνικά",
    entries: [
      e("καλημέρα", "kah-lee-MEH-rah", "noun", "good morning", "guten Morgen", "Καλημέρα, Μαρία!", "Good morning, Maria!", "Guten Morgen, Maria!", "A greeting that literally wishes a good day.", "Ein Gruß, der wörtlich einen guten Tag wünscht.", "A1", "greeting"),
      e("παρέα", "pah-REH-ah", "noun", "company; group of friends", "Gesellschaft; Freundeskreis", "Πίνουμε καφέ με την παρέα.", "We drink coffee with friends.", "Wir trinken Kaffee mit Freunden.", "It is about the people around the moment.", "Es geht um die Menschen um den Moment herum.", "A2", "people"),
      e("σιγά", "see-GHAH", "adverb", "slowly; gently", "langsam; vorsichtig", "Περπάτα σιγά.", "Walk slowly.", "Geh langsam.", "A small word for lowering speed or intensity.", "Ein kleines Wort, um Tempo oder Intensität zu senken.", "A1", "pace"),
      e("θάλασσα", "THAH-lah-sah", "noun", "sea", "Meer", "Η θάλασσα είναι ήρεμη.", "The sea is calm.", "Das Meer ist ruhig.", "The theta starts with the th sound in thin.", "Theta beginnt wie das englische th in thin.", "A1", "nature"),
      e("χαμόγελο", "hah-MOH-yeh-loh", "noun", "smile", "Lächeln", "Έχει ένα ζεστό χαμόγελο.", "She has a warm smile.", "Sie hat ein warmes Lächeln.", "A warm word with a soft middle.", "Ein warmes Wort mit weicher Mitte.", "A2", "people"),
      e("φως", "fohs", "noun", "light", "Licht", "Το φως μπαίνει στο δωμάτιο.", "The light enters the room.", "Das Licht kommt ins Zimmer.", "Short, bright, and easy to spot.", "Kurz, hell und leicht zu erkennen.", "A1", "nature")
    ],
  },
  Italian: {
    code: "it",
    nativeName: "Italiano",
    entries: [
      e("allora", "al-LOH-rah", "adverb", "so; then; well", "also; dann; nun", "Allora, cominciamo?", "So, shall we begin?", "Also, fangen wir an?", "A conversation hinge you will hear constantly.", "Ein Gesprächsscharnier, das du ständig hörst.", "A1", "everyday"),
      e("passeggiata", "pas-sed-JAH-tah", "noun", "walk; stroll", "Spaziergang", "Facciamo una passeggiata.", "Let's take a walk.", "Machen wir einen Spaziergang.", "A daily-life classic after dinner.", "Ein Alltagsklassiker nach dem Abendessen.", "A1", "movement"),
      e("magari", "mah-GAH-ree", "adverb", "maybe; if only", "vielleicht; wenn nur", "Magari domani piove meno.", "Maybe tomorrow it rains less.", "Vielleicht regnet es morgen weniger.", "Can be practical maybe or wistful if only.", "Kann praktisches vielleicht oder sehnsüchtiges wenn nur sein.", "B1", "mood"),
      e("sorriso", "sor-REE-zoh", "noun", "smile", "Lächeln", "Il suo sorriso è gentile.", "His smile is kind.", "Sein Lächeln ist freundlich.", "Notice the double r rhythm.", "Achte auf den Rhythmus des doppelten r.", "A2", "people"),
      e("presto", "PRES-toh", "adverb", "soon; early", "bald; früh", "Ci vediamo presto.", "See you soon.", "Wir sehen uns bald.", "Tiny, useful, and friendly.", "Winzig, nützlich und freundlich.", "A1", "time"),
      e("tranquillo", "tran-KWEEL-loh", "adjective", "calm; relaxed", "ruhig; entspannt", "Resta tranquillo.", "Stay calm.", "Bleib ruhig.", "Also used to reassure someone.", "Auch benutzt, um jemanden zu beruhigen.", "A2", "mood")
    ],
  },
  Japanese: {
    code: "ja",
    nativeName: "日本語",
    entries: [
      e("木漏れ日", "komorebi", "noun", "sunlight filtering through trees", "Sonnenlicht, das durch Bäume fällt", "木漏れ日がきれいです。", "The sunlight through the trees is beautiful.", "Das Licht durch die Bäume ist schön.", "A precise nature image in one word.", "Ein genaues Naturbild in einem Wort.", "B1", "nature"),
      e("いただきます", "itadakimasu", "phrase", "said before eating", "Spruch vor dem Essen", "いただきます。", "Thank you for the meal.", "Danke für das Essen.", "It expresses gratitude before a meal.", "Es drückt Dankbarkeit vor dem Essen aus.", "A1", "food"),
      e("散歩", "sanpo", "noun", "walk; stroll", "Spaziergang", "朝、散歩します。", "I take a walk in the morning.", "Morgens mache ich einen Spaziergang.", "Two compact characters for an everyday walk.", "Zwei kompakte Zeichen für einen Alltagsspaziergang.", "A1", "movement"),
      e("大丈夫", "daijoubu", "adjective", "okay; all right", "in Ordnung; okay", "大丈夫ですか。", "Are you okay?", "Geht es dir gut?", "One of the most useful reassurance words.", "Eines der nützlichsten Beruhigungswörter.", "A1", "care"),
      e("懐かしい", "natsukashii", "adjective", "nostalgic; fondly remembered", "nostalgisch; vertraut schön", "この歌は懐かしい。", "This song feels nostalgic.", "Dieses Lied fühlt sich nostalgisch an.", "A warm feeling toward a remembered thing.", "Ein warmes Gefühl gegenüber etwas Erinnertem.", "B1", "feeling"),
      e("よろしく", "yoroshiku", "phrase", "please treat me well; nice to meet you", "Bitte gut mit mir umgehen; freut mich", "よろしくお願いします。", "Nice to meet you; please take care of it.", "Freut mich; bitte kümmere dich darum.", "Context decides the exact English.", "Der Kontext entscheidet die genaue Übersetzung.", "A2", "greeting")
    ],
  },
  Korean: {
    code: "ko",
    nativeName: "한국어",
    entries: [
      e("안녕하세요", "an-nyeong-ha-se-yo", "phrase", "hello", "hallo", "안녕하세요, 반갑습니다.", "Hello, nice to meet you.", "Hallo, freut mich.", "Polite and safe for most first meetings.", "Höflich und sicher für die meisten ersten Treffen.", "A1", "greeting"),
      e("괜찮아요", "gwaen-chan-a-yo", "phrase", "it is okay", "es ist okay", "저는 괜찮아요.", "I am okay.", "Mir geht es gut.", "Useful for reassurance and small apologies.", "Nützlich für Beruhigung und kleine Entschuldigungen.", "A1", "care"),
      e("산책", "san-chaek", "noun", "walk; stroll", "Spaziergang", "저녁에 산책해요.", "I take a walk in the evening.", "Abends mache ich einen Spaziergang.", "A calm everyday activity word.", "Ein ruhiges Alltagswort.", "A1", "movement"),
      e("미소", "mi-so", "noun", "smile", "Lächeln", "그는 미소를 지었어요.", "He smiled.", "Er lächelte.", "Short and graceful.", "Kurz und anmutig.", "A2", "people"),
      e("바다", "ba-da", "noun", "sea", "Meer", "바다가 보여요.", "I can see the sea.", "Ich kann das Meer sehen.", "Two open syllables, easy to remember.", "Zwei offene Silben, leicht zu merken.", "A1", "nature"),
      e("천천히", "cheon-cheon-hi", "adverb", "slowly", "langsam", "천천히 말해 주세요.", "Please speak slowly.", "Sprich bitte langsam.", "Repeat the first shape: slow, slow.", "Wiederhole die erste Form: langsam, langsam.", "A1", "pace")
    ],
  },
  Spanish: {
    code: "es",
    nativeName: "Español",
    entries: [
      e("amanecer", "ah-mah-neh-SER", "noun", "sunrise; dawn", "Sonnenaufgang; Morgengrauen", "El amanecer fue silencioso.", "The sunrise was quiet.", "Der Sonnenaufgang war still.", "Also a verb: to dawn.", "Auch ein Verb: anbrechen.", "A2", "time"),
      e("sobremesa", "soh-breh-MEH-sah", "noun", "time spent talking after a meal", "Zeit zum Reden nach dem Essen", "La sobremesa duró una hora.", "The after-meal conversation lasted an hour.", "Das Gespräch nach dem Essen dauerte eine Stunde.", "Literally over table.", "Wörtlich über dem Tisch.", "B1", "food"),
      e("aprovechar", "ah-proh-veh-CHAR", "verb", "to make the most of", "nutzen; ausnutzen", "Aprovecha el día.", "Make the most of the day.", "Nutze den Tag.", "A practical word for using an opportunity well.", "Ein praktisches Wort, um eine Gelegenheit gut zu nutzen.", "A2", "everyday"),
      e("cariño", "kah-REE-nyoh", "noun", "affection; dear", "Zuneigung; Liebling", "Gracias, cariño.", "Thank you, dear.", "Danke, Liebling.", "Can be a feeling or a warm address.", "Kann ein Gefühl oder eine warme Anrede sein.", "A2", "people"),
      e("despacio", "des-PAH-syoh", "adverb", "slowly", "langsam", "Habla despacio, por favor.", "Please speak slowly.", "Sprich bitte langsam.", "A must-have learner sentence.", "Ein Muss-Satz für Lernende.", "A1", "pace"),
      e("ojalá", "oh-hah-LAH", "interjection", "hopefully; if only", "hoffentlich; wenn doch", "Ojalá haga sol mañana.", "Hopefully it is sunny tomorrow.", "Hoffentlich ist es morgen sonnig.", "A wish in one musical word.", "Ein Wunsch in einem musikalischen Wort.", "A2", "mood")
    ],
  },
  Swedish: {
    code: "sv",
    nativeName: "Svenska",
    entries: [
      e("lagom", "LAH-gom", "adjective", "just the right amount", "genau richtig; maßvoll", "Kaffet är lagom varmt.", "The coffee is just warm enough.", "Der Kaffee ist genau richtig warm.", "Not too much, not too little.", "Nicht zu viel, nicht zu wenig.", "A2", "balance"),
      e("fika", "FEE-kah", "noun", "coffee break with something sweet", "Kaffeepause mit etwas Süßem", "Vi tar en fika klockan tre.", "We take a coffee break at three.", "Wir machen um drei eine Kaffeepause.", "Social pause, not just caffeine.", "Soziale Pause, nicht nur Koffein.", "A1", "food"),
      e("morgon", "MOR-gon", "noun", "morning", "Morgen", "God morgon!", "Good morning!", "Guten Morgen!", "The everyday start-of-day word.", "Das alltägliche Wort für den Tagesanfang.", "A1", "time"),
      e("snäll", "snell", "adjective", "kind; nice", "freundlich; lieb", "Hon är snäll.", "She is kind.", "Sie ist freundlich.", "The ä is bright and short.", "Das ä ist hell und kurz.", "A1", "people"),
      e("glädje", "GLEH-dyeh", "noun", "joy", "Freude", "Musiken ger mig glädje.", "The music gives me joy.", "Die Musik gibt mir Freude.", "A compact word for a bright feeling.", "Ein kompaktes Wort für ein helles Gefühl.", "A2", "feeling"),
      e("lugn", "loongn", "adjective", "calm", "ruhig", "Kvällen är lugn.", "The evening is calm.", "Der Abend ist ruhig.", "Useful for people, weather, and rooms.", "Nützlich für Menschen, Wetter und Räume.", "A1", "mood")
    ],
  },
  Turkish: {
    code: "tr",
    nativeName: "Türkçe",
    entries: [
      e("merhaba", "mehr-hah-bah", "phrase", "hello", "hallo", "Merhaba, nasılsın?", "Hello, how are you?", "Hallo, wie geht es dir?", "A friendly first word.", "Ein freundliches erstes Wort.", "A1", "greeting"),
      e("yavaş", "yah-vash", "adjective", "slow", "langsam", "Lütfen yavaş konuş.", "Please speak slowly.", "Sprich bitte langsam.", "The ş sounds like sh.", "Das ş klingt wie sch.", "A1", "pace"),
      e("günaydın", "gew-nahy-DUHN", "phrase", "good morning", "guten Morgen", "Günaydın, anne.", "Good morning, mom.", "Guten Morgen, Mama.", "Literally day bright.", "Wörtlich etwa Tag hell.", "A1", "greeting"),
      e("kolay", "koh-LIE", "adjective", "easy", "einfach", "Bu soru kolay.", "This question is easy.", "Diese Frage ist einfach.", "Often paired with gelsin as a kind wish for work.", "Oft mit gelsin als freundlicher Wunsch bei Arbeit.", "A1", "everyday"),
      e("umut", "oo-MOOT", "noun", "hope", "Hoffnung", "Umut her zaman var.", "There is always hope.", "Es gibt immer Hoffnung.", "Short, steady, and useful.", "Kurz, ruhig und nützlich.", "A2", "feeling"),
      e("gezmek", "gez-MEK", "verb", "to wander; to travel around", "umhergehen; herumreisen", "Şehirde gezmek istiyorum.", "I want to wander around the city.", "Ich möchte in der Stadt herumgehen.", "A flexible verb for moving through places.", "Ein flexibles Verb für Bewegung durch Orte.", "A2", "movement")
    ],
  },
};

const partLabels = {
  en: {
    adjective: "adjective",
    adverb: "adverb",
    interjection: "interjection",
    noun: "noun",
    particle: "particle",
    phrase: "phrase",
    verb: "verb",
  },
  de: {
    adjective: "Adjektiv",
    adverb: "Adverb",
    interjection: "Ausruf",
    noun: "Substantiv",
    particle: "Partikel",
    phrase: "Phrase",
    verb: "Verb",
  },
};

const aliases = new Map();
for (const [name, language] of Object.entries(targetLanguages)) {
  aliases.set(name.toLowerCase(), name);
  aliases.set(language.code.toLowerCase(), name);
  aliases.set(language.nativeName.toLowerCase(), name);
}
aliases.set("portuguese", "Brazilian Portuguese");
aliases.set("pt", "Brazilian Portuguese");
aliases.set("br", "Brazilian Portuguese");
aliases.set("brasilianisches portugiesisch", "Brazilian Portuguese");
aliases.set("danish", "Danish");
aliases.set("dänisch", "Danish");
aliases.set("daenisch", "Danish");
aliases.set("dutch", "Dutch");
aliases.set("niederländisch", "Dutch");
aliases.set("niederlaendisch", "Dutch");
aliases.set("english", "English");
aliases.set("englisch", "English");
aliases.set("french", "French");
aliases.set("französisch", "French");
aliases.set("franzoesisch", "French");
aliases.set("german", "German");
aliases.set("deutsch", "German");
aliases.set("greek", "Greek");
aliases.set("griechisch", "Greek");
aliases.set("italian", "Italian");
aliases.set("italienisch", "Italian");
aliases.set("japanese", "Japanese");
aliases.set("japanisch", "Japanese");
aliases.set("korean", "Korean");
aliases.set("koreanisch", "Korean");
aliases.set("spanish", "Spanish");
aliases.set("spanisch", "Spanish");
aliases.set("swedish", "Swedish");
aliases.set("schwedisch", "Swedish");
aliases.set("turkish", "Turkish");
aliases.set("türkisch", "Turkish");
aliases.set("tuerkisch", "Turkish");

function e(
  word,
  pronunciation,
  partOfSpeech,
  translationEn,
  translationDe,
  example,
  exampleEn,
  exampleDe,
  noteEn,
  noteDe,
  level,
  theme,
) {
  return {
    word,
    pronunciation,
    partOfSpeech,
    translations: {
      en: translationEn,
      de: translationDe,
    },
    example,
    exampleTranslations: {
      en: exampleEn,
      de: exampleDe,
    },
    notes: {
      en: noteEn,
      de: noteDe,
    },
    level,
    theme,
  };
}

function normalizeTargetLanguage(value) {
  const key = String(value || "").trim().toLowerCase();
  return aliases.get(key) || "French";
}

function normalizeTranslationLanguage(value) {
  const key = String(value || "").trim().toLowerCase();
  return key === "de" ? "de" : "en";
}

function normalizeDayKey(value, displayAt) {
  const raw = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const date = new Date(raw);
    if (Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === raw) {
      return raw;
    }
  }
  return displayDate(displayAt).toISOString().slice(0, 10);
}

function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pickEntry(entries, dayKey, languageName, seed) {
  // Hash only the starting position. Hashing each date can repeat yesterday's word.
  const offset = hashString(`${languageName}|${seed}`);
  const utcDay = Date.parse(dayKey) / 86_400_000;
  const index = ((utcDay + offset) % entries.length + entries.length) % entries.length;
  return { entry: entries[index], index };
}

function practicePrompt(word, translationLanguage) {
  if (translationLanguage === "de") {
    return `Schreib einen kurzen Satz mit "${word}" und lies ihn laut.`;
  }
  return `Write one short sentence with "${word}" and say it out loud.`;
}

export default async function handler({ query }) {
  const targetLanguage = normalizeTargetLanguage(query.targetLanguage || query.language);
  const translationLanguage = normalizeTranslationLanguage(query.translationLanguage);
  const dayKey = normalizeDayKey(query.date, query.displayAt);
  const seed = String(query.seed || "");
  const language = targetLanguages[targetLanguage];
  const { entry, index } = pickEntry(language.entries, dayKey, targetLanguage, seed);
  const partOfSpeech =
    partLabels[translationLanguage]?.[entry.partOfSpeech] || entry.partOfSpeech;

  return {
    dayKey,
    index,
    count: language.entries.length,
    targetLanguage,
    targetLanguageCode: language.code,
    targetLanguageNativeName: language.nativeName,
    translationLanguage,
    word: entry.word,
    pronunciation: entry.pronunciation,
    partOfSpeech,
    translation: entry.translations[translationLanguage] || entry.translations.en,
    example: entry.example,
    exampleTranslation:
      entry.exampleTranslations[translationLanguage] || entry.exampleTranslations.en,
    note: entry.notes[translationLanguage] || entry.notes.en,
    practice: practicePrompt(entry.word, translationLanguage),
    level: entry.level,
    theme: entry.theme,
    updatedAt: new Date().toISOString(),
  };
}
