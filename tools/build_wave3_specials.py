#!/usr/bin/env python3
"""
Wave 3 Transcript-Verified Episode Builder — Crossing 100+ Exact YouTube Episodes!
Adds 26 Authentic Episodes from:
  - The KViz Show Live Tour, KVizzing Masters & Anyone Can KViz (14 episodes)
  - KVizzing Evenings & Members Specials (12 episodes)
Also adds 6 brand-new 4-Clue Progressive Connect rounds to `question-bank.json`!
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
APP_DB = REPO_ROOT / "backend" / "kvizzing.db"

BANK = json.loads((REPO_ROOT / "src" / "data" / "question-bank.json").read_text(encoding="utf-8"))
EPISODES = json.loads((REPO_ROOT / "src" / "data" / "seed-packs.json").read_text(encoding="utf-8"))

WAVE3_EPISODES = [
    # ==========================================================================
    # SERIES 4: THE KVIZ SHOW, MASTERS & ANYONE CAN KVIZ (14 EPISODES)
    # ==========================================================================
    {
        "id": "ep-masters-01-dhoni",
        "series": "The KViz Show & Masters",
        "title": "KVizzing Masters · Ep. 1 (MS Dhoni Special!)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "🚁",
        "videoId": "tEdhjXRh6E0",
        "panelists": "Gautam, Nikunj, Bijal & Arjun",
        "description": "Ultimate Thala Buzzer Special! Dhoni's Bihar debut, his lone international wicket, Musharraf's hair advice & 2011 WC Six!",
        "source_tag": "KVizzing Masters · Ep. 1",
        "questions": [
            {"topic": "sports", "difficulty": "medium", "clue": "Before Jharkhand was carved out as a separate state, MS Dhoni made his Ranji Trophy first-class debut in 1999–2000 for which state team?", "answer": "Bihar", "aliases": []},
            {"topic": "sports", "difficulty": "easy", "clue": "How many runs did MS Dhoni score on his ODI debut for India against Bangladesh in Chattogram in December 2004 (run out on his very first ball)?", "answer": "0", "aliases": ["Zero", "Duck", "Golden Duck"]},
            {"topic": "sports", "difficulty": "medium", "clue": "During India's 2006 tour of Pakistan, which head of state complimented Dhoni at the presentation ceremony and urged him 'Do not get a haircut!'?", "answer": "Pervez Musharraf", "aliases": ["Musharraf"]},
            {"topic": "sports", "difficulty": "hard", "clue": "MS Dhoni bowled occasionally in ODIs and claimed exactly ONE international wicket (clean bowled in the 2009 Champions Trophy vs West Indies). Name the batter!", "answer": "Travis Dowlin", "aliases": ["Dowlin"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Off which Sri Lankan right-arm seamer did MS Dhoni launch his immortal Wankhede six to seal the 2011 Cricket World Cup Final?", "answer": "Nuwan Kulasekara", "aliases": ["Kulasekara"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Dan Gardner conceived the mobile app 'RunPee' while squirming through Peter Jackson's 3-hour 'King Kong'—what does the app tell moviegoers?", "answer": "Best time for a bathroom break", "aliases": ["Toilet break", "Bathroom break", "Pee break"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Tabitha King fished three crumpled pages out of her husband Stephen King's trash can in 1973—saving his debut telekinetic prom-night novel sold to Brian De Palma for $2,500! Name it.", "answer": "Carrie", "aliases": []},
        ],
    },
    {
        "id": "ep-masters-02-potter",
        "series": "The KViz Show & Masters",
        "title": "KVizzing Masters · Ep. 2 (Star Wars, Cetaphil & Oasis)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🪄",
        "videoId": "EVHKixxfYPU",
        "panelists": "Kartikeya (KP), Nikunj, Chinmay & Akanksha",
        "description": "World Cup Champion KP vs Runner-Up Nikunj! Star Wars 'Clankers', Galderma's Cetaphil, Oasis at Knebworth & Quant MF!",
        "source_tag": "KVizzing Masters · Ep. 2",
        "questions": [
            {"topic": "cinema", "difficulty": "medium", "clue": "Clone troopers in 'Star Wars: The Clone Wars' coined a metallic slang slur for Separatist Battle Droids because of the noisy sound their joints made while marching—recently adopted online for AI bots! Name the word.", "fundaHint": "Sounds like rattling metal!", "answer": "Clanker", "aliases": ["Clankers"]},
            {"topic": "biztech", "difficulty": "hard", "clue": "Spun out of Nestlé and L'Oréal in 1981 and headquartered in Switzerland, which dermatology giant manufactures every dermatologist's favourite gentle cleanser 'Cetaphil'?", "fundaHint": "Sounds like Karan Johar's studio!", "answer": "Galderma", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Over 2.5 million Britons (~4% of the UK population!) applied for tickets to this warring Manchester brothers' two August 1996 Knebworth concerts—before they shocked the world with a 2025 reunion tour! Name the band.", "fundaHint": "Liam & Noel Gallagher.", "answer": "Oasis", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "Founded by Sandeep Tandon and famed for its 'VLRT' data-driven model, which high-flying Indian mutual fund house made headlines during a mid-2024 SEBI front-running probe?", "fundaHint": "Mathematical trading term.", "answer": "Quant Mutual Fund", "aliases": ["Quant", "Quant MF"]},
        ],
    },
    {
        "id": "ep-masters-03-srk",
        "series": "The KViz Show & Masters",
        "title": "KVizzing Masters · Ep. 3 (Shah Rukh Khan Special!)",
        "format": "pounce_bounce",
        "difficulty": "easy",
        "thumbnail": "👑",
        "videoId": "3gwJmRWP6cQ",
        "panelists": "Gautam, Nikunj, Shailesh & Anushri",
        "description": "King Khan Special! Om Shanti Om's Pappu Master, Robbie Williams' CGI Chimpanzee biopic, Spitting Image, Cleopatra & NATO!",
        "source_tag": "KVizzing Masters · Ep. 3",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "In Farah Khan's 'Om Shanti Om' (2007), which versatile Marathi and Hindi actor played junior artist Om Prakash Makhija's loyal best friend 'Pappu Master'?", "fundaHint": "'Iqbal' star & Allu Arjun's Hindi voice in 'Pushpa'!", "answer": "Shreyas Talpade", "aliases": ["Talpade"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Because pop star Robbie Williams felt like a 'performing monkey' throughout his boy-band fame, director Michael Gracey portrayed him throughout the 2024 biopic 'Better Man' as a CGI version of what primate?", "fundaHint": "Closest living relative to humans.", "answer": "Chimpanzee", "aliases": ["Chimp"]},
            {"topic": "world", "difficulty": "easy", "clue": "Immortalized by Shakespeare, Elizabeth Taylor, and Asterix comics alike, which last active ruler of Egypt's Ptolemaic Kingdom spoke nine languages including native Egyptian?", "fundaHint": "Queen of the Nile.", "answer": "Cleopatra", "aliases": ["Cleopatra VII"]},
            {"topic": "world", "difficulty": "medium", "clue": "What two-word English idiom for an uncanny lookalike (also a famously savage 1980s British latex-puppet satire show) evolved from 'spit and image'—meaning someone looks as if they were spat right out of their parent's mouth?", "fundaHint": "'He's the ___ ___ of his father!'", "answer": "Spitting Image", "aliases": []},
            {"topic": "world", "difficulty": "easy", "clue": "Signed in Washington, D.C. on April 4, 1949 following the Berlin Blockade and the 1948 Prague coup, which collective-defence alliance's Lord Ismay quipped its goal was 'to keep the Soviet Union out, the Americans in, and the Germans down'?", "fundaHint": "Article 5.", "answer": "NATO", "aliases": ["North Atlantic Treaty Organization"]},
        ],
    },
    {
        "id": "ep-kviz-s1-01",
        "series": "The KViz Show & Masters",
        "title": "The KViz Show · S1 Ep. 1 (Whitefield, Sprite, Cornetto & Naatu Naatu)",
        "format": "pounce_bounce",
        "difficulty": "easy",
        "thumbnail": "🍦",
        "videoId": "frvA8kpf7Ho",
        "panelists": "Nishant, Abhishek & Vedant",
        "description": "How Bengaluru's Whitefield got its name, why Cornetto has a chocolate plug at the bottom, Sprite's Fanta origin & Kyiv's Naatu Naatu!",
        "source_tag": "The KViz Show · S1E1",
        "questions": [
            {"topic": "india", "difficulty": "medium", "clue": "In 1882, Maharaja Chamarajendra Wadiyar X granted 3,900 acres of land east of Bangalore to the Eurasian and Anglo-Indian Association (led by D. S. White) for a farming settlement—today Bengaluru's biggest IT corridor! Name it.", "fundaHint": "Named after Mr. White!", "answer": "Whitefield", "aliases": ["White Field"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "First developed in West Germany in 1959 as 'Fanta Klare Zitrone' ('Clear Lemon Fanta'), Coca-Cola launched it in the US in 1961 to take on 7-Up under what crisp 6-letter name?", "fundaHint": "'Clear Hai!'", "answer": "Sprite", "aliases": []},
            {"topic": "world", "difficulty": "easy", "clue": "In 1959, Naples gelato maker Spica solved soggy wafer cones by coating the inside with oil/chocolate—inadvertently leaving a solid chocolate plug at the pointy bottom of what ice-cream cone ('little horn' in Italian)?", "fundaHint": "'Just One ___!'", "answer": "Cornetto", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "S. S. Rajamouli secured permission to shoot 'Naatu Naatu' outside Kyiv's Mariinskyi Presidential Palace in August 2021 largely because Ukraine's President had himself been a beloved TV comedy actor! Which song or film?", "fundaHint": "Volodymyr Zelenskyy ('Servant of the People').", "answer": "RRR", "aliases": ["Naatu Naatu"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "Launched by King on Facebook in 2012, featured in Psy's 'Gentleman' video, and played daily on Indian metro commutes by millions of moms and uncles—name the match-three mobile juggernaut!", "fundaHint": "'Sweet! Tasty! Divine!'", "answer": "Candy Crush Saga", "aliases": ["Candy Crush"]},
        ],
    },
    {
        "id": "ep-kviz-s1-03",
        "series": "The KViz Show & Masters",
        "title": "The KViz Show · S1 Ep. 3 (Adidas's €1600 Three Stripes & Purple Sectors)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "👟",
        "videoId": "QT9X3sIc9oE",
        "panelists": "Vineet, Abhishek & Nishant",
        "description": "Adidas buying its 3 stripes for 2 bottles of whiskey, F1's Purple Sector, Nobel Laureates in Prison & Cherry Garcia!",
        "source_tag": "The KViz Show · S1E3",
        "questions": [
            {"topic": "sports", "difficulty": "medium", "clue": "After the 1952 Helsinki Olympics, Adi Dassler paid Finnish running-shoe brand 'Karhu' €1,600 (in today's money) plus two bottles of good whiskey to buy the trademark rights to what iconic visual design?", "fundaHint": "Still on every pair of Sambas & Gazelles!", "answer": "Three Stripes", "aliases": ["Adidas Three Stripes", "3 Stripes"]},
            {"topic": "sports", "difficulty": "easy", "clue": "On Formula 1 timing screens, yellow means slower than your best and green means personal best—what royal colour lights up when a driver sets the fastest sector or lap of EVERYBODY on track?", "fundaHint": "Also an idiom ('___ patch') for peak form!", "answer": "Purple", "aliases": ["Purple Sector", "Purple Patch"]},
            {"topic": "world", "difficulty": "medium", "clue": "Carl von Ossietzky (1935), Aung San Suu Kyi (1991), Liu Xiaobo (2010), Ales Bialiatski (2022), and Narges Mohammadi (2023) share what poignant distinction at the moment they were awarded the Nobel Peace Prize?", "fundaHint": "Empty chair in Oslo!", "answer": "In Prison", "aliases": ["Under arrest", "Imprisoned", "Detained", "Jailed"]},
            {"topic": "india", "difficulty": "medium", "clue": "Adopted son of exiled Peshwa Baji Rao II at Bithoor who led the 1857 uprising at Kanpur before vanishing mysteriously into the Nepal foothills—by what popular two-word title is Dhondu Pant known?", "fundaHint": "'Nana' + 'Sahib'.", "answer": "Nana Sahib", "aliases": ["Nana Saheb"]},
        ],
    },
    {
        "id": "ep-kviz-s1-04",
        "series": "The KViz Show & Masters",
        "title": "The KViz Show · S1 Ep. 4 (Karaoke's Unpatented Billions, Ross's Sandwich & 'My Bad')",
        "format": "pounce_bounce",
        "difficulty": "easy",
        "thumbnail": "🎤",
        "videoId": "1VPVrWLYbKw",
        "panelists": "Gaurav, Anirudh & Vineet",
        "description": "Daisuke Inoue's Karaoke machine, Ross Geller's 'Moist Maker', Squirrels vs the US Power Grid, Tom Cruise Day & 'My Bad!'",
        "source_tag": "The KViz Show · S1E4",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Kobe drummer Daisuke Inoue taped backing tracks inside a coin-operated red Juke-8 box in 1971 so tipsy businessmen could sing along, forgot to patent it (losing ~$150M), and won the 2004 Ig Nobel Peace Prize for inventing what?", "fundaHint": "Japanese for 'Empty Orchestra'!", "answer": "Karaoke", "aliases": ["Karaoke Machine"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "On 'Friends', Ross Geller suffers a workplace meltdown ('MY SANDWICH?!') when his museum boss eats his leftover Thanksgiving turkey sandwich featuring a gravy-soaked middle slice of bread he calls the what?", "fundaHint": "The ___ Maker!", "answer": "Moist Maker", "aliases": ["Friends Thanksgiving Sandwich", "Ross's Sandwich"]},
            {"topic": "sports", "difficulty": "medium", "clue": "7'7\" Sudanese NBA shot-blocking legend Manute Bol apologized to Golden State Warriors teammates after throwing away passes in late-1980s pickup games with a two-word phrase instead of 'My fault!'—popularizing what everyday slang?", "fundaHint": "'Oops, ___ ___!'", "answer": "My bad", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Because 'The Last Samurai' grossed more in Japan than in the US and boosted tourism, Japan's Memorial Day Association officially declared October 10 (6+4=10, matching his 60s birthday/visits) as a national day celebrating which Hollywood star?", "fundaHint": "Maverick & Ethan Hunt.", "answer": "Tom Cruise", "aliases": []},
            {"topic": "world", "difficulty": "easy", "clue": "Cybersecurity trackers ('CyberSquirrel1') proved that far more power-grid blackouts—including shutting down NASDAQ twice in 1987 & 1994—were caused not by foreign hackers, but by which bushy-tailed rodents chewing transformer wires?", "fundaHint": "Acorn hoarders!", "answer": "Squirrels", "aliases": ["Squirrel"]},
        ],
    },
    {
        "id": "ep-kviz-s3-01",
        "series": "The KViz Show & Masters",
        "title": "The KViz Show · S3 Ep. 1 (Sis Ganj Salute, Man in Finance & Mt. Fuji Lawson)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "⛩️",
        "videoId": "0k4Je55_acI",
        "panelists": "Shaminder, Siddhesh & Apratim",
        "description": "Why the Sikh Regiment salutes twice on Kartavya Path, Fujikawaguchiko's Lawson black screen & 'Man in Finance, 6'5\", Blue Eyes'!",
        "source_tag": "The KViz Show · S3E1",
        "questions": [
            {"topic": "india", "difficulty": "medium", "clue": "Built in Chandni Chowk on the spot where Guru Tegh Bahadur Ji was martyred in 1675 on Aurangzeb's orders, which historic shrine receives a special salute from the Sikh Regiment before they salute the President in the parade?", "fundaHint": "Gurudwara ___ ___ Sahib.", "answer": "Gurudwara Sis Ganj Sahib", "aliases": ["Sis Ganj Sahib", "Sis Ganj"]},
            {"topic": "world", "difficulty": "medium", "clue": "In May 2024, exasperated officials in Fujikawaguchiko erected a 2.5-metre black mesh barrier outside a Lawson convenience store to block unruly Instagram tourists from photographing what snow-capped icon rising above the store's blue roof?", "fundaHint": "Japan's highest peak.", "answer": "Mount Fuji", "aliases": ["Mt Fuji", "Fuji"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "Megan Boni ('Girl On Couch') posted a satirical 19-second TikTok chant in April 2024 listing four impossible dating criteria ('trust fund, 6'5\", blue eyes')—looking for a man in which industry?", "fundaHint": "Wall Street!", "answer": "Finance", "aliases": ["Man in Finance"]},
            {"topic": "world", "difficulty": "hard", "clue": "Swiss physician Johannes Hofer coined this word in 1688 (from Greek 'nostos' = homecoming + 'algos' = pain) as a medical diagnosis for homesick Swiss mercenaries weeping on hearing Alpine cowbells! What warm modern word?", "fundaHint": "Missing the good old days.", "answer": "Nostalgia", "aliases": []},
        ],
    },
    {
        "id": "ep-kviz-s3-07-blr",
        "series": "The KViz Show & Masters",
        "title": "The KViz Show · S3 Ep. 7 Bengaluru (Ikigai, Mridangam, Philomena Cunk & Babylon)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🥁",
        "videoId": "2q-HIZuBj60",
        "panelists": "Siddharth, Jatin & Bengaluru Finalists",
        "description": "Sanskrit 'Clay Body' Mridangam, Japanese Ikigai, Bill Bryson, Philomena Cunk's deadpan interviews & Hanging Gardens in Nineveh!",
        "source_tag": "The KViz Show · Bengaluru",
        "questions": [
            {"topic": "india", "difficulty": "medium", "clue": "Derived from the Sanskrit words 'Mrid' (clay/earth) + 'Angam' (body/limb), name the ancient double-sided Carnatic percussion drum!", "fundaHint": "Essential in every Carnatic kutcheri.", "answer": "Mridangam", "aliases": []},
            {"topic": "world", "difficulty": "easy", "clue": "Popularized globally by Héctor García and Francesc Miralles's Okinawa bestseller, what Japanese concept ('reason for being') sits at the intersection of what you love, what you're good at, what the world needs, and what you can be paid for?", "fundaHint": "6 letters starting with I.", "answer": "Ikigai", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Created by Charlie Brooker and played with deadpan brilliance by Diane Morgan ('Pump Up the Jam' running gag!), which mockumentary presenter asks Oxford historians questions like 'Was King Arthur a lot of fun?'", "fundaHint": "Cunk on Earth!", "answer": "Philomena Cunk", "aliases": ["Cunk", "Diane Morgan"]},
            {"topic": "world", "difficulty": "hard", "clue": "Oxford Assyriologist Stephanie Dalley argued that the legendary 'Hanging Gardens'—the only Ancient Wonder never located by archaeologists—were actually built not in Babylon, but 500 km north in Nineveh! Which wonder?", "fundaHint": "Terraced Mesopotamian gardens.", "answer": "Hanging Gardens of Babylon", "aliases": ["Hanging Gardens"]},
        ],
    },
    {
        "id": "ep-kviz-s4-blr-gen",
        "series": "The KViz Show & Masters",
        "title": "The KViz Show · S4 Bengaluru Live (Kohli's Whites, Bhimbetka, Fortnite & Stayin' Alive)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🎸",
        "videoId": "Baeez7FOIFw",
        "panelists": "Bengaluru Live Stage Finalists",
        "description": "CPR at 103 BPM ('Stayin' Alive'), 30,000-year-old Bhimbetka caves, Gandhari's curse on Krishna & Fortnite!",
        "source_tag": "KViz Live · Bengaluru",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "American Heart Association CPR trainers instruct bystanders performing chest compressions to pump at 100–120 beats per minute by humming which aptly titled 1977 Bee Gees disco anthem?", "fundaHint": "Literally keeps the patient alive! (Also featured in 'The Office' CPR scene!)", "answer": "Stayin' Alive", "aliases": ["Staying Alive"]},
            {"topic": "india", "difficulty": "medium", "clue": "Discovered in 1957 by archaeologist V. S. Wakankar from a train window in Raisen district, Madhya Pradesh, which UNESCO site preserves Stone Age rock paintings spanning 30,000+ years?", "fundaHint": "Named after Bhima's sitting place!", "answer": "Bhimbetka", "aliases": ["Bhimbetka Rock Shelters", "Bhimbetka Caves"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "Built in just two months in 2017 by Epic Games as a free spin-off after watching 'PUBG' explode, which game hosted Travis Scott and Ariana Grande virtual concerts for millions of players?", "fundaHint": "Victory Royale & Floss dance!", "answer": "Fortnite", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "At the end of the Kurukshetra War in the Mahabharata, which blindfolded queen—grief-stricken over her 100 slain sons—cursed Lord Krishna that his own Yadava clan would destroy itself 36 years later?", "fundaHint": "Mother of the Kauravas.", "answer": "Gandhari", "aliases": []},
        ],
    },
    {
        "id": "ep-kviz-s4-mum-gen",
        "series": "The KViz Show & Masters",
        "title": "The KViz Show · S4 Mumbai Live (Pakistan's 'Indigo' Alphabet, Baked Alaska & Mir Jafar)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🎙️",
        "videoId": "Gfii-zARQVQ",
        "panelists": "Mumbai Live Stage Finalists",
        "description": "Why Pakistan pilots say 'Indigo' instead of 'India' in NATO phonetics, Delmonico's Baked Alaska, Truman Capote & Orient Express!",
        "source_tag": "KViz Live · Mumbai",
        "questions": [
            {"topic": "india", "difficulty": "medium", "clue": "In the NATO phonetic alphabet, 'I' stands for 'India'—except in Pakistani aviation/military radio, where operators refuse to say 'India' and substitute a 6-letter word that ironically names India's largest airline! What word?", "fundaHint": "6E airline!", "answer": "Indigo", "aliases": ["IndiGo"]},
            {"topic": "world", "difficulty": "medium", "clue": "Chef Charles Ranhofer at New York's Delmonico's insulated ice cream inside sponge cake and browned meringue in 1876, naming the hot-outside, frozen-inside dessert to celebrate Secretary Seward's 1867 purchase of which US territory from Russia?", "fundaHint": "Baked ___!", "answer": "Baked Alaska", "aliases": ["Alaska"]},
            {"topic": "world", "difficulty": "medium", "clue": "Truman Capote travelled to Holcomb, Kansas in 1959 with childhood best friend Harper Lee to research the Clutter family murders—pioneering the 'non-fiction novel' with what chilling 3-word 1966 bestseller?", "fundaHint": "In ___ ___.", "answer": "In Cold Blood", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "Which commander-in-chief betrayed Nawab Siraj-ud-Daulah to Robert Clive at the 1757 Battle of Plassey—turning his name into South Asia's equivalent of 'Quisling' or 'Benedict Arnold'?", "fundaHint": "Mir ___.", "answer": "Mir Jafar", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Inspired by the real 1932 Lindbergh baby kidnapping AND Agatha Christie's own train getting stranded in a snowdrift near Istanbul for 5 days, name her 1934 Hercule Poirot masterpiece where every suspect is guilty!", "fundaHint": "Murder on the ___ ___.", "answer": "Murder on the Orient Express", "aliases": ["Orient Express"]},
        ],
    },
    {
        "id": "ep-kviz-s4-blr-movies",
        "series": "The KViz Show & Masters",
        "title": "The KViz Show · S4 Bengaluru Movies Edition (Edge of Tomorrow, Seventh Seal & Aar Paar)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🎞️",
        "videoId": "vUKNLeI-J84",
        "panelists": "Bengaluru Live Cinema Finalists",
        "description": "Hiroshi Sakurazaka's 'All You Need Is Kill' -> Edge of Tomorrow, Chess with Death in The Seventh Seal & Guru Dutt's Aar Paar!",
        "source_tag": "KViz Movies · Bengaluru",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Adapted from Hiroshi Sakurazaka's Japanese light novel 'All You Need Is Kill' ('Live. Die. Repeat.'), which 2014 sci-fi action gem traps Tom Cruise in a time loop alongside Emily Blunt's 'Full Metal Bitch'?", "fundaHint": "Directed by Doug Liman.", "answer": "Edge of Tomorrow", "aliases": ["Live Die Repeat"]},
            {"topic": "cinema", "difficulty": "hard", "clue": "Parodied in 'Bill & Ted' and 'Last Action Hero', which 1957 Ingmar Bergman Swedish masterpiece opens with medieval knight Antonius Block playing a game of chess on a rocky beach against Death himself?", "fundaHint": "The ___ Seal.", "answer": "The Seventh Seal", "aliases": ["Seventh Seal"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "O. P. Nayyar composed the breezy accordion classic 'Babuji Dheere Chalna' (sung by Geeta Dutt) for which 1954 noir crime comedy directed by and starring Guru Dutt?", "fundaHint": "Rhyming two-word title: ___ Paar.", "answer": "Aar Paar", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Michael Mann's 1995 Los Angeles crime epic 'Heat' electrified moviegoers with a 6-minute diner coffee conversation marking the VERY FIRST time which two Oscar titans ever shared a scene face-to-face on screen?", "fundaHint": "They starred in 'The Godfather Part II' in separate timelines!", "answer": "Al Pacino and Robert De Niro", "aliases": ["De Niro and Pacino", "Pacino and De Niro"]},
        ],
    },
    {
        "id": "ep-anyone-qf1",
        "series": "The KViz Show & Masters",
        "title": "Anyone Can KViz · QF1 (Why Bira Has '91', Hajmola, Antilia's Snow Room & Masala Bonds)",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "🍺",
        "videoId": "qPkVsDC2nAw",
        "panelists": "Abhijeet, Dr. Alpesh, Atul & Ketki",
        "description": "Crowd-favourite accessible buzzer quiz! Why Bira 91 chose '91', Dabur's Hajmola, Antilia, M. F. Husain & Masala Bonds!",
        "source_tag": "Anyone Can KViz · QF1",
        "questions": [
            {"topic": "biztech", "difficulty": "easy", "clue": "Ankur Jain named his craft beer brand 'Bira 91'—'Bira' means brother in Punjabi colloquial slang, while what does the number '91' represent?", "answer": "India's Country Calling Code", "aliases": ["+91", "ISD Code", "Country Code 91"]},
            {"topic": "india", "difficulty": "easy", "clue": "In 1978/1984, Dabur compressed its traditional 'Sudhavardhak' digestive powder into tangy tablets chewed by millions after meals—under what household name?", "answer": "Hajmola", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "Standing 27 storeys tall on Mumbai's Altamount Road with 3 helipads, a 168-car garage, and an indoor snow room, name Mukesh Ambani's residence!", "answer": "Antilia", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "Immortalized jokingly by Anil Kapoor's 'Majnu Bhai' in 'Welcome', how do we better know legendary barefoot modernist painter Maqbool Fida?", "answer": "M. F. Husain", "aliases": ["MF Husain", "Husain"]},
            {"topic": "biztech", "difficulty": "medium", "clue": "What spicy culinary nickname did the IFC give to rupee-denominated bonds issued outside India (so foreign investors bear the currency risk)?", "answer": "Masala Bonds", "aliases": ["Masala Bond"]},
            {"topic": "india", "difficulty": "easy", "clue": "Painted terracotta-pink in 1876 by Maharaja Sawai Ram Singh to welcome the Prince of Wales, which Indian capital is known as the 'Pink City'?", "answer": "Jaipur", "aliases": []},
        ],
    },
    {
        "id": "ep-anyone-qf3",
        "series": "The KViz Show & Masters",
        "title": "Anyone Can KViz · QF3 (Envelope Riddle, Sun Microsystems, Soonicorns & Desi Hip-Hop)",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "🎙️",
        "videoId": "edSRzMtXPv0",
        "panelists": "Ria, Nikhil, Rohan & Bhaskar",
        "description": "What starts & ends with E and holds 1 letter? Plus Vinod Khosla's SUN acronym, Soonicorns, Gully Boy & Emiway Bantai!",
        "source_tag": "Anyone Can KViz · QF3",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Classic Toss Riddle: What 8-letter word starts with 'E', ends with 'E', and usually contains only ONE letter?", "answer": "Envelope", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "Co-founded in 1982 by Vinod Khosla, Andy Bechtolsheim, and Scott McNealy (creators of Java), what university's network does 'SUN' in 'Sun Microsystems' stand for?", "answer": "Stanford University", "aliases": ["Stanford", "Stanford University Network"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "Startup investors blend 'Soon' + 'Unicorn' into what single portmanteau for a fast-growing startup on the verge of crossing a $1 billion valuation?", "answer": "Soonicorn", "aliases": ["Soonicorns"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Zoya Akhtar's 'Gully Boy' (2019) was directly inspired by the lives of Mumbai street rappers DIVINE (Vivian Fernandes) and Naved Shaikh—better known as whom?", "answer": "Naezy", "aliases": ["DIVINE and Naezy"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Mumbai independent rapper Bilal Shaikh ('Machayenge') took his two-word stage name by blending his idols Eminem + Lil Wayne! Name him.", "answer": "Emiway Bantai", "aliases": ["Emiway"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Born Stanley Martin Lieber, which Marvel Comics legend co-created Spider-Man, Iron Man, the X-Men, and Black Panther while appearing in famous MCU cameos?", "answer": "Stan Lee", "aliases": []},
        ],
    },
    {
        "id": "ep-members-02-tatarevenge",
        "series": "The KViz Show & Masters",
        "title": "KVizzing w/ Members · Ep. 2 (Ratan Tata's JLR Revenge, Punch-Drunk & Turn the Tables)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🐆",
        "videoId": "hmy8w2j37Aw",
        "panelists": "Sanveer, Nikunj, Chetan & Aditya",
        "description": "Ford's 1999 'Why did you enter passenger cars?' snub -> Tata buying JLR in 2008, 'Turn the Tables', 'Bless You' & 'Bucket List'!",
        "source_tag": "Members Quiz · Ep. 2",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "In 1999 in Detroit, Ford executives humiliated Ratan Tata over the Indica ('Why did you start a car division at all?'). Nine years later during the 2008 crash, Ford's chairman thanked Tata for 'doing us a big favour' by buying which twin British luxury marques for $2.3B?", "fundaHint": "JLR!", "answer": "Jaguar Land Rover", "aliases": ["JLR", "Jaguar and Land Rover"]},
            {"topic": "world", "difficulty": "easy", "clue": "In 17th-century backgammon and chess ('tables'), physically rotating the board 180 degrees forced your winning opponent to play from your losing position—giving English what 3-word idiom for reversing a disadvantage?", "fundaHint": "How the turntables!", "answer": "Turn the Tables", "aliases": ["Turning the tables"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Surprisingly NOT centuries old, the ubiquitous phrase 'Bucket List' (things to do before you 'kick the bucket') entered popular English only after screenwriter Justin Zackham coined it for which 2007 Jack Nicholson & Morgan Freeman film?", "fundaHint": "Directed by Rob Reiner.", "answer": "The Bucket List", "aliases": ["Bucket List"]},
            {"topic": "world", "difficulty": "medium", "clue": "During the 6th-century Plague of Justinian, Pope Gregory I urged Christians to offer an instant two-word prayer whenever someone sneezed—since sneezing was feared to be the first symptom of fatal plague! What everyday response?", "fundaHint": "Said right after 'Achoo!'", "answer": "Bless you", "aliases": ["God bless you"]},
        ],
    },

    # ==========================================================================
    # SERIES 5: KVIZZING EVENINGS & THEMED SPECIALS (12 EPISODES)
    # ==========================================================================
    {
        "id": "ep-eve-oscars",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · Oscars Special (ft. Maanvi Gagroo)",
        "format": "pounce_bounce",
        "difficulty": "easy",
        "thumbnail": "🏆",
        "videoId": "VhpAE2NW3Fw",
        "panelists": "Maanvi Gagroo, Aditya & Fuzail",
        "description": "Kate Winslet's bathroom Oscar, WWII plaster Oscars, Moonlight vs La La Land envelope chaos & Marlon Brando's boycott!",
        "source_tag": "Evenings · Oscars",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Which 'Titanic' and 'The Reader' star keeps her Best Actress Oscar on the back of her guest-bathroom toilet so dinner guests can secretly pick it up in front of the mirror and practice tearful acceptance speeches without awkwardness?", "fundaHint": "Played Rose DeWitt Bukater.", "answer": "Kate Winslet", "aliases": ["Winslet"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "At the 2017 Oscars, PwC accountant Brian Cullinan tweeted a backstage photo of Emma Stone and accidentally handed Warren Beatty the duplicate Best Actress envelope—causing 'La La Land' to be announced before producer Jordan Horowitz held up the card for which real Best Picture winner?", "fundaHint": "Directed by Barry Jenkins.", "answer": "Moonlight", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "At the March 1973 Oscars, who boycotted his Best Actor win for 'The Godfather' and sent Apache activist Sacheen Littlefeather onto the stage to protest Hollywood's treatment of Native Americans?", "fundaHint": "Vito Corleone.", "answer": "Marlon Brando", "aliases": ["Brando"]},
            {"topic": "world", "difficulty": "medium", "clue": "For three years starting in 1942, Academy Award statuettes were cast out of painted plaster instead of gold-plated bronze (later swapped for real metal) because of copper/tin rationing during what global event?", "fundaHint": "1939–1945.", "answer": "World War II", "aliases": ["WWII", "Second World War", "WW2"]},
        ],
    },
    {
        "id": "ep-eve-sitcoms",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · Sitcoms Special (ft. Maanvi Gagroo)",
        "format": "pounce_bounce",
        "difficulty": "easy",
        "thumbnail": "🛋️",
        "videoId": "7mO5iBnxvPc",
        "panelists": "Maanvi Gagroo, Ria & Rikesh",
        "description": "Sarabhai vs Sarabhai's 'Okra', Derry Girls, WandaVision's Sitcom Decades & Disney India's 'Palak Pe Jhalak'!",
        "source_tag": "Evenings · Sitcoms",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "'Bhindi is so middle-class, Monisha—call it Okra!' — Which snooty South Mumbai matriarch played by Ratna Pathak Shah delivered immortal burns on 'Sarabhai vs Sarabhai'?", "fundaHint": "Indravadan's wife!", "answer": "Maya Sarabhai", "aliases": ["Maya", "Sarabhai vs Sarabhai"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Created by Lisa McGee and set in 1990s Northern Ireland during the final years of 'The Troubles', which beloved Channel 4 comedy follows Erin, Orla, Clare, Michelle, and 'the wee English fella' James?", "fundaHint": "Painted on a famous mural in Londonderry/Derry!", "answer": "Derry Girls", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Each episode of this 2021 Marvel miniseries paid homage to a different decade of American TV sitcoms—from 1950s black-and-white 'I Love Lucy' to 'Malcolm in the Middle' and 'Modern Family'—inside Westview's hex. Name it!", "fundaHint": "Elizabeth Olsen & Paul Bettany.", "answer": "WandaVision", "aliases": ["Wanda Vision"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Disney Channel India's 2015 series 'Palak Pe Jhalak' (about a Delhi teenager who sees sudden psychic visions of the future!) was the official Indian adaptation of which hit 2000s Disney sitcom?", "fundaHint": "Raven-Symoné!", "answer": "That's So Raven", "aliases": ["Thats So Raven"]},
        ],
    },
    {
        "id": "ep-eve-kohli",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · Virat Kohli Special!",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🏏",
        "videoId": "OPAHjh06UDo",
        "panelists": "Naman, Parth & Sagar",
        "description": "King Kohli Deep Dive! Emerging Players triumph in Australia, Mohali 100th Test, Zimbabwe T20I debut & Jayasuriya > Warne!",
        "source_tag": "Evenings · Kohli KViz",
        "questions": [
            {"topic": "sports", "difficulty": "medium", "clue": "Virat Kohli played his landmark `100th Test match` in March 2022 (where Ravindra Jadeja smashed 175* and took 9 wickets against Sri Lanka) at the PCA IS Bindra Stadium in which city?", "fundaHint": "Chandigarh tri-city!", "answer": "Mohali", "aliases": []},
            {"topic": "sports", "difficulty": "medium", "clue": "Everyone remembers MS Dhoni's T20I debut, while Virat Kohli made his T20I debut in June 2010 under Suresh Raina's captaincy at Harare Sports Club against which African nation?", "fundaHint": "Capital: Harare.", "answer": "Zimbabwe", "aliases": []},
            {"topic": "sports", "difficulty": "medium", "clue": "Classic Cricket Bar-Bet from Kohli KViz: Which explosive Sri Lankan opening batter actually finished his career with MORE ODI wickets (`323`) than Australian spin legend Shane Warne (`293`)?!", "fundaHint": "Matara Marauder!", "answer": "Sanath Jayasuriya", "aliases": ["Jayasuriya"]},
            {"topic": "sports", "difficulty": "easy", "clue": "On October 23, 2022 at a packed MCG (90,293 fans) chasing 28 off 8 balls, Virat Kohli hit a straight-back-foot six dubbed by ICC the 'Shot of the Century' off which Pakistani fast bowler?", "fundaHint": "19th over, 5th ball!", "answer": "Haris Rauf", "aliases": ["Rauf"]},
        ],
    },
    {
        "id": "ep-eve-ipl",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · IPL Special (ft. Anirban, Sorabh Pant & Vishal)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🏆",
        "videoId": "XhH1sY-mXxM",
        "panelists": "Anirban Dasgupta, Saurav Mehta, Sorabh Pant & Vishal Dayama",
        "description": "2008's Five 'Icon Players', Title Sponsors timeline (DLF -> Pepsi -> Vivo -> TATA), Rinku's 5 Sixes & Orange Cap quirks!",
        "source_tag": "Evenings · IPL Special",
        "questions": [
            {"topic": "sports", "difficulty": "medium", "clue": "Ahead of the inaugural 2008 IPL auction, Sachin Tendulkar (MI), Sourav Ganguly (KKR), Rahul Dravid (RCB), Yuvraj Singh (KXIP), and Virender Sehwag (DD) weren't auctioned—instead earning 15% above their team's top bid under what 2-word designation?", "fundaHint": "MS Dhoni wasn't one—which is why CSK could bid for him!", "answer": "Icon Players", "aliases": ["Icon Player"]},
            {"topic": "sports", "difficulty": "easy", "clue": "DLF (2008–12), Pepsi (2013–15), Dream11 (2020), and TATA (2022–present) all held IPL's marquee naming rights—which smartphone brand held the title sponsorship from 2016–19 and 2021?", "fundaHint": "Blue logo smartphone giant.", "answer": "Vivo", "aliases": []},
            {"topic": "sports", "difficulty": "easy", "clue": "On April 9, 2023 in Ahmedabad, needing 29 runs off the final 5 balls against Gujarat Titans' Yash Dayal, which KKR left-hander smashed 5 consecutive sixes to pull off IPL's greatest heist?", "fundaHint": "Aligarh's finest!", "answer": "Rinku Singh", "aliases": ["Rinku"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Who won the very first Orange Cap in the inaugural 2008 IPL season—piling up 616 runs at an average of 68.44 as an uncapped Australian left-hander for Kings XI Punjab?", "fundaHint": "Shaun ___.", "answer": "Shaun Marsh", "aliases": ["Marsh"]},
        ],
    },
    {
        "id": "ep-eve-elections",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · Indian Elections Special",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🗳️",
        "videoId": "gzvXwXfWxx8",
        "panelists": "KVizzing Members Panel",
        "description": "Heroic 1st CEC Sukumar Sen (who also ran Sudan's 1st election!), Abolished Anglo-Indian Seats, NOTA's designer & Karunanidhi!",
        "source_tag": "Evenings · Elections",
        "questions": [
            {"topic": "india", "difficulty": "medium", "clue": "Appointed India's first Chief Election Commissioner in 1950, this mathematician-civil servant designed color-coded pictorial ballot boxes for 173 million mostly non-literate voters—and did it so brilliantly that Sudan invited him to run their first election in 1953! Name him.", "fundaHint": "Sukumar ___.", "answer": "Sukumar Sen", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "Under the 104th Constitutional Amendment Act (effective January 2020), Parliament ended the 70-year practice of the President nominating two members to the Lok Sabha from which specific community?", "fundaHint": "Kept total elected strength at 543 instead of 545!", "answer": "Anglo-Indian", "aliases": ["Anglo-Indians", "Anglo Indian Community"]},
            {"topic": "india", "difficulty": "easy", "clue": "Introduced on EVMs in 2013 following a Supreme Court ruling (with a ballot-paper-and-black-cross icon designed by NID Ahmedabad), what 4-letter button lets voters reject every candidate on the list?", "fundaHint": "None Of The Above.", "answer": "NOTA", "aliases": ["None of the Above"]},
            {"topic": "india", "difficulty": "hard", "clue": "Five-time Tamil Nadu Chief Minister who first shot to statewide fame at age 28 writing the fiery rationalist screenplay for Sivaji Ganesan's iconic 1952 debut film 'Parasakthi'!", "fundaHint": "'Kalaignar'.", "answer": "M. Karunanidhi", "aliases": ["Karunanidhi"]},
        ],
    },
    {
        "id": "ep-eve-history",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · World History Special (ft. Biswa & Nihal)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "📜",
        "videoId": "lrekRDYbyS4",
        "panelists": "Biswa Kalyan Rath, Nihal Parashar & Prashant Raj",
        "description": "London's 1814 Beer Flood, Rosetta Stone's 3 Scripts, Sake Dean Mahomed introducing 'Shampoo' to Britain & Caesarion!",
        "source_tag": "Evenings · World History",
        "questions": [
            {"topic": "world", "difficulty": "medium", "clue": "In October 1814 at Meux & Co's Horse Shoe Brewery on Tottenham Court Road, London, a 22-foot wooden fermentation vat ruptured—unleashing a 15-foot wave of 1.4 million litres of what beverage through St Giles?", "fundaHint": "Porter ___!", "answer": "Beer", "aliases": ["London Beer Flood", "Porter Beer"]},
            {"topic": "world", "difficulty": "easy", "clue": "Unearthed by Napoleon's soldiers in 1799 in the Nile Delta town of Rashid, which granodiorite stele inscribed with the same decree in Hieroglyphic, Demotic, and Ancient Greek unlocked Egyptian hieroglyphs (and inspired a language-learning app)?", "fundaHint": "Housed in the British Museum.", "answer": "Rosetta Stone", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "Patna-born traveller Sake Dean Mahomed opened Britain's first Indian curry house ('Hindoostanee Coffee House', 1810) and became 'Surgeon' to Kings George IV & William IV at Brighton by introducing 'Champi'—giving English what everyday hair-care word?", "fundaHint": "Lather, rinse, repeat!", "answer": "Shampoo", "aliases": ["Shampooing"]},
            {"topic": "world", "difficulty": "medium", "clue": "Smuggled inside a rolled-up carpet into her palace chambers in Alexandria in 48 BCE to bypass her brother Ptolemy XIII's guards, Cleopatra forged an alliance (and had son 'Caesarion') with which Roman general?", "fundaHint": "'Veni, vidi, vici'.", "answer": "Julius Caesar", "aliases": ["Caesar"]},
        ],
    },
    {
        "id": "ep-eve-2023-wrap",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · Pop Culture & Headlines Special (ft. Rohan, Kanan & Anirban)",
        "format": "pounce_bounce",
        "difficulty": "easy",
        "thumbnail": "🎤",
        "videoId": "GpPUR2fNbcg",
        "panelists": "Rohan Joshi, Kanan Gill & Anirban Dasgupta",
        "description": "Taylor Swift singing 3.5 hours on a treadmill for the Eras Tour, Kai Cenat's 'Rizz' Word of the Year & Sufjan Stevens!",
        "source_tag": "Evenings · Headlines",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "To build stamina for a 44-song, 3.5-hour stadium setlist that became the first concert tour in history to cross `$1 billion` (and `$2B`), which superstar trained for 6 months singing the entire setlist aloud while running on a treadmill?", "fundaHint": "The Eras Tour!", "answer": "Taylor Swift", "aliases": ["Swift"]},
            {"topic": "world", "difficulty": "easy", "clue": "Shortened from the middle syllable of 'charisma' and popularized by Twitch streamer Kai Cenat, which 4-letter Gen-Z slang term for effortless romantic charm was crowned Oxford Word of the Year 2023?", "fundaHint": "Unspoken ___!", "answer": "Rizz", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Indie folk singer-songwriter ___ Stevens earned an Oscar nomination for 'Mystery of Love'—written for Luca Guadagnino's sun-drenched 2017 Italian coming-of-age romance 'Call Me by Your Name'!", "fundaHint": "Also famous for his album 'Illinois'.", "answer": "Sufjan Stevens", "aliases": ["Sufjan"]},
            {"topic": "world", "difficulty": "easy", "clue": "Operated by OceanGate to visit the Titanic wreck at 3,800 metres depth using an experimental carbon-fibre hull and a Logitech gamepad controller, name the submersible that tragically imploded in June 2023.", "fundaHint": "5 letters, echoes 'Titanic'!", "answer": "Titan", "aliases": ["Titan Submersible"]},
        ],
    },
    {
        "id": "ep-eve-cwc-wk1",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · Cricket World Cup Classics (ft. Anirban & Biswa)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🏆",
        "videoId": "peM5egNZxgw",
        "panelists": "Anirban Dasgupta, Biswa Kalyan Rath, Saurav & Vishwas",
        "description": "1983 Final Heroes, Kevin O'Brien's Bengaluru stunner, East Africa's 1975 team, Shakib Al Hasan & Unbeaten Champions!",
        "source_tag": "Evenings · CWC Classics",
        "questions": [
            {"topic": "sports", "difficulty": "easy", "clue": "In the 1983 World Cup Final at Lord's (defending just 183!), Kris Srikkanth top-scored with 38—who won Player of the Match (in BOTH the Semi-Final and Final!) after scoring 26 and taking the final wicket of Michael Holding lbw?", "fundaHint": "'Jimmy'!", "answer": "Mohinder Amarnath", "aliases": ["Amarnath"]},
            {"topic": "sports", "difficulty": "medium", "clue": "At Bengaluru's Chinnaswamy Stadium on March 2, 2011, pink-haired Irishman Kevin O'Brien blasted a 50-ball century—the fastest in World Cup history at the time—to chase down 328 against which stunned arch-rival?", "fundaHint": "Strauss's team!", "answer": "England", "aliases": []},
            {"topic": "sports", "difficulty": "hard", "clue": "At the inaugural 8-team 1975 Prudential Cricket World Cup, India's solitary victory came against a combined multinational associate team representing Kenya, Uganda, Tanzania, and Zambia! Under what geographic name did that team play?", "fundaHint": "___ Africa.", "answer": "East Africa", "aliases": []},
            {"topic": "sports", "difficulty": "medium", "clue": "At the 2019 Cricket World Cup (scoring 606 runs & taking 11 wickets!), which Bangladesh superstar joined Yuvraj Singh as the only players to score 50+ AND take a 5-wicket haul in the same World Cup match?", "fundaHint": "Greatest all-rounder in Bangladesh history.", "answer": "Shakib Al Hasan", "aliases": ["Shakib"]},
        ],
    },
    {
        "id": "ep-eve-indep-kullu",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · Desi Lore Special (ft. Kullu, Devaiah & Vishwas)",
        "format": "pounce_bounce",
        "difficulty": "easy",
        "thumbnail": "🇮🇳",
        "videoId": "wum-93IsiGM",
        "panelists": "Aditya Kulshreshth (Kullu), Devaiah Bopanna & Vishwas",
        "description": "Raghuram Rajan's 2005 Jackson Hole warning ('Inside Job'), Keibul Lamjao's floating phumdis, Dena Bank & Doordarshan nostalgia!",
        "source_tag": "Evenings · Desi Special",
        "questions": [
            {"topic": "biztech", "difficulty": "medium", "clue": "Dismissed as a 'Luddite' in 2005 when he presented a paper at Jackson Hole warning that Wall Street incentives could trigger a catastrophic financial meltdown, which future RBI Governor was vindicated in 2008 and featured in Oscar-winning doc 'Inside Job'?", "fundaHint": "'I Do What I Do' author.", "answer": "Raghuram Rajan", "aliases": ["Rajan"]},
            {"topic": "india", "difficulty": "easy", "clue": "Characterized by floating circular mats of decomposing vegetation called 'phumdis' and home to the dancing brow-antlered Sangai deer, Keibul Lamjao in Manipur holds what unique world record among national parks?", "fundaHint": "Rests on Loktak Lake!", "answer": "Only Floating National Park", "aliases": ["Floating National Park", "World's only floating national park"]},
            {"topic": "india", "difficulty": "medium", "clue": "Founded in 1938 by the family of Devkaran Nanjee (contracting **De**vkaran **Na**njee into its 4-letter name and featuring Goddess Lakshmi in its logo before merging into Bank of Baroda), name the bank!", "fundaHint": "Sounds like 'to give' in Hindi!", "answer": "Dena Bank", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Written by Manohar Shyam Joshi and directed by Ramesh Sippy on Doordarshan in 1986–87, which Partition family saga starring Alok Nath ('Master Haveliram') emptied Indian streets every Tuesday and Saturday?", "fundaHint": "Means 'Foundation' in Urdu/Hindi.", "answer": "Buniyaad", "aliases": []},
        ],
    },
    {
        "id": "ep-eve-fifa",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · FIFA World Cup Special!",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "⚽",
        "videoId": "oHhQQ5MJhUU",
        "panelists": "KVizzing Football Panel",
        "description": "Fastest-finger FIFA World Cup buzzers: Pickles the Dog, Just Fontaine's 13 goals, Telstar, Vuvuzelas & Morocco 2022!",
        "source_tag": "Evenings · FIFA WC",
        "questions": [
            {"topic": "sports", "difficulty": "easy", "clue": "In March 1966 in London, the stolen Jules Rimet World Cup trophy was sniffed out wrapped in newspaper under a garden hedge by a black-and-white mongrel dog named what?", "answer": "Pickles", "aliases": ["Pickles the Dog"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Which nation became the VERY FIRST African and Arab team ever to reach a FIFA World Cup Semi-Final at Qatar 2022?", "answer": "Morocco", "aliases": []},
            {"topic": "sports", "difficulty": "hard", "clue": "French striker Just Fontaine scored an untouchable record of how many goals in a SINGLE FIFA World Cup tournament (in 1958, wearing borrowed boots)?", "answer": "13", "aliases": ["Thirteen"]},
            {"topic": "sports", "difficulty": "easy", "clue": "What plastic stadium horn buzzed like a swarm of giant bees throughout every match of the 2010 FIFA World Cup in South Africa?", "answer": "Vuvuzela", "aliases": ["Vuvuzelas"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Adidas's iconic 32-panel black-and-white 1970 World Cup ball—designed to show up clearly on black-and-white televisions—was named after which communications satellite ('Star of Television')?", "answer": "Telstar", "aliases": []},
            {"topic": "sports", "difficulty": "easy", "clue": "Who scored a hat-trick in the 2022 FIFA World Cup Final against Argentina (joining Sir Geoff Hurst as the only men to score 3 in a final), yet still finished on the losing side?", "answer": "Kylian Mbappe", "aliases": ["Mbappe", "Kylian Mbappé"]},
        ],
    },
    {
        "id": "ep-eve-t20wc",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · T20 World Cup Special!",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "🏏",
        "videoId": "ZCM_mkiI-AY",
        "panelists": "KVizzing Cricket Panel",
        "description": "2007 Bowl-Out vs Pakistan, Yuvraj's 12-ball 50, Carlos Brathwaite ('Remember the Name!'), Suryakumar's Catch & Misbah's Scoop!",
        "source_tag": "Evenings · T20 WC",
        "questions": [
            {"topic": "sports", "difficulty": "easy", "clue": "In the tied 2007 World T20 group clash against Pakistan in Durban, Virender Sehwag, Harbhajan Singh, and Robin Uthappa hit the stumps 3–0 in what tie-breaker format?", "answer": "Bowl-out", "aliases": ["Bowl out"]},
            {"topic": "sports", "difficulty": "easy", "clue": "At Durban on September 19, 2007, off which young England pacer did Yuvraj Singh smash 6 sixes in 6 balls on his way to a 12-ball fifty?", "answer": "Stuart Broad", "aliases": ["Broad"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Who took the running catch off Misbah-ul-Haq's scoop at short fine-leg to seal India's inaugural 2007 T20 World Cup title in Johannesburg?", "answer": "S. Sreesanth", "aliases": ["Sreesanth"]},
            {"topic": "sports", "difficulty": "medium", "clue": "'___ ___, remember the name!' — Which West Indies all-rounder clubbed 4 consecutive sixes off Ben Stokes in the final over at Eden Gardens to win the 2016 T20 World Cup?", "answer": "Carlos Brathwaite", "aliases": ["Brathwaite"]},
            {"topic": "sports", "difficulty": "easy", "clue": "At Kensington Oval, Barbados in June 2024, whose miraculous boundary-rope juggling catch off David Miller in the 20th over sealed India's second T20 World Cup crown?", "answer": "Suryakumar Yadav", "aliases": ["SKY", "Surya"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Which Netherlands all-rounder stunned hosts England in the opening match of the 2009 T20 World Cup at Lord's (the Dutch pulled off another upset over South Africa in 2022!)?", "answer": "Ryan ten Doeschate", "aliases": ["Tom de Grooth", "Netherlands"]},
        ],
    },
    {
        "id": "ep-eve-music",
        "series": "KVizzing Evenings",
        "title": "KVizzing Evenings · World Music Day Special!",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "🎵",
        "videoId": "GrmdJaLnZlk",
        "panelists": "KVizzing Music Panel",
        "description": "Bohemian Rhapsody's 6-minute gamble, Mile Sur Mera Tumhara, Abbey Road's zebra crossing, Pancham Da & Vinyl Records!",
        "source_tag": "Evenings · Music KViz",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Record executives warned Queen that nobody would play a 5-minute-55-second single with an operatic 'Galileo! Scaramouche!' middle section on radio in 1975—name the immortal track!", "answer": "Bohemian Rhapsody", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "First telecast on Independence Day 1988 featuring Pt. Bhimsen Joshi, Lata Mangeshkar, Kamal Haasan, and Sachin/Kapil/Prakash Padukone, name Doordarshan's iconic national-integration anthem!", "answer": "Mile Sur Mera Tumhara", "aliases": ["Mile Sur"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "By what affectionate nickname ('Fifth Note') is legendary Bollywood music director Rahul Dev Burman universally known?", "answer": "Pancham", "aliases": ["Pancham Da", "R. D. Burman"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "On August 8, 1969 at 11:35 AM, photographer Iain Macmillan climbed a stepladder in the middle of a North London street for 10 minutes while a policeman held traffic—shooting the cover of which Beatles album?", "answer": "Abbey Road", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Before streaming, standard full-length vinyl albums spun on turntables at 33⅓ RPM ('LP'), while 7-inch singles spun faster at what number of revolutions per minute?", "answer": "45", "aliases": ["45 RPM"]},
            {"topic": "india", "difficulty": "medium", "clue": "Yashraj Mukhate turned Kokilaben's 'Saath Nibhaana Saathiya' kitchen interrogation into a viral 2020 musical beat—what 4-word Hindi question became the hook?", "answer": "Rasode mein kaun tha", "aliases": ["Rasode me kaun tha"]},
        ],
    },
]

# Also add 6 fresh 4-Clue Progressive Connect Rounds to enrich 4-Clue Connect in 2-Click Instant Play!
EXTRA_CONNECT_ROUNDS = [
    {
        "topic": "india",
        "difficulty": "easy",
        "prompt": "Name the iconic Indian train / railway route!",
        "answer": "Darjeeling Himalayan Railway",
        "aliases": ["Toy Train", "Darjeeling Toy Train"],
        "explanation": "Built between 1879 and 1881 on a 2-foot narrow gauge with Batasia Loop, UNESCO listed it in 1999!",
        "clues": [
            "Clue 1 (+40): Built between 1879 and 1881 by Franklin Prestage on a tiny 2-foot (610 mm) narrow gauge",
            "Clue 2 (+30): Climbs from 100m at New Jalpaiguri to 2,258m at Ghum (India's highest railway station!) using Z-reversals and the Batasia Loop",
            "Clue 3 (+20): Immortalized when Rajesh Khanna sang 'Mere Sapno Ki Rani' alongside Sharmila Tagore's compartment in 'Aradhana'",
            "Clue 4 (+10): UNESCO World Heritage 'Toy Train' in the Queen of the Hills!",
        ],
    },
    {
        "topic": "biztech",
        "difficulty": "easy",
        "prompt": "Name the everyday invention!",
        "answer": "Post-it Notes",
        "aliases": ["Post-it", "Sticky Notes"],
        "explanation": "Spencer Silver accidentally created a weak adhesive at 3M in 1968; Art Fry used it to stop hymn bookmarks falling out!",
        "clues": [
            "Clue 1 (+40): Started as a 1968 lab 'failure' when 3M chemist Dr. Spencer Silver tried to invent super-strong aerospace glue and made microspheres that barely stuck",
            "Clue 2 (+30): Colleague Art Fry had his 'Eureka!' moment in 1974 when paper slips kept fluttering out of his church choir hymnal",
            "Clue 3 (+20): Its signature Canary Yellow colour was a pure accident—the lab next door only had scrap yellow paper left!",
            "Clue 4 (+10): Peel-and-stick square reminder notes stuck on computer monitors everywhere!",
        ],
    },
    {
        "topic": "cinema",
        "difficulty": "medium",
        "prompt": "Name the legendary Studio Ghibli film!",
        "answer": "Spirited Away",
        "aliases": ["Sen to Chihiro no Kamikakushi"],
        "explanation": "Hayao Miyazaki's 2001 masterpiece remains the first hand-drawn non-English animated Oscar winner!",
        "clues": [
            "Clue 1 (+40): Hayao Miyazaki wrote it for the 10-year-old daughter of his friend after realizing girls her age had few non-romantic heroines",
            "Clue 2 (+30): Features a silent, mask-wearing spirit named 'No-Face' ('Kaonashi') and soot sprites carrying coal for boiler-man Kamaji",
            "Clue 3 (+20): Ten-year-old Chihiro's parents are transformed into pigs after greedily eating food at an abandoned spirit bathhouse run by Yubaba",
            "Clue 4 (+10): 2003 Academy Award winner for Best Animated Feature!",
        ],
    },
    {
        "topic": "sports",
        "difficulty": "medium",
        "prompt": "Name the iconic Olympic event!",
        "answer": "Marathon",
        "aliases": [],
        "explanation": "The awkward 42.195 km (26 miles 385 yards) distance was fixed at the 1908 London Olympics so the race started at Windsor Castle and finished right in front of Queen Alexandra's Royal Box!",
        "clues": [
            "Clue 1 (+40): Originally ~40 km in 1896 Athens, its weird modern extra '385 yards' was added in 1908 solely so British royal children could watch the start from Windsor Castle nursery windows",
            "Clue 2 (+30): Ethiopian barefoot runner Abebe Bikila won Olympic Gold in Rome 1960 running past the Arch of Constantine at night",
            "Clue 3 (+20): Eliud Kipchoge broke the two-hour barrier (`1:59:40`) in an assisted Vienna exhibition in 2019",
            "Clue 4 (+10): 42.195 km (`26.2 miles`) road race inspired by Pheidippides running from a Greek battlefield!",
        ],
    },
    {
        "topic": "world",
        "difficulty": "medium",
        "prompt": "Name the iconic Paris landmark!",
        "answer": "Eiffel Tower",
        "aliases": ["La Tour Eiffel"],
        "explanation": "Dismissed by Guy de Maupassant (who ate lunch inside it daily 'because it's the only place in Paris I don't have to see it!'), it was saved from demolition in 1909 because it doubled as a military radio antenna!",
        "clues": [
            "Clue 1 (+40): Writer Guy de Maupassant hated it so fiercely that he ate lunch in its restaurant every day—claiming it was the ONLY spot in the city where he couldn't see it!",
            "Clue 2 (+30): Built under a 20-year permit and scheduled to be torn down for scrap in 1909, it was saved solely because the French military used its tip as a wireless radiotelegraph antenna",
            "Clue 3 (+20): Conman Victor Lustig famously 'sold' it twice for scrap metal to gullible dealers in 1925",
            "Clue 4 (+10): 330-metre wrought-iron lattice icon on the Champ de Mars!",
        ],
    },
    {
        "topic": "india",
        "difficulty": "medium",
        "prompt": "Name the beloved Indian comic strip / mascot!",
        "answer": "Amul Girl",
        "aliases": ["Utterly Butterly Girl", "Amul Moppet"],
        "explanation": "Created in 1966 by Sylvester daCunha and illustrator Eustace Fernandes in polka-dot dress as a cheeky answer to Polson's 'Butter Girl'!",
        "clues": [
            "Clue 1 (+40): Born in 1966 at Mumbai ad agency ASP when Sylvester daCunha and illustrator Eustace Fernandes needed a mischievous rival to Polson's 'goody-two-shoes' butter mascot",
            "Clue 2 (+30): Her very first outdoor hoarding in Mumbai showed her kneeling beside a bed praying: 'Give us this day our daily bread... with butter'",
            "Clue 3 (+20): Holds the Guinness World Record for the longest-running outdoor topical billboard campaign",
            "Clue 4 (+10): Blue-haired moppet in a red-and-white polka-dot dress ('Utterly Butterly Delicious')!",
        ],
    },
]


def main() -> None:
    existing_ids = {e["id"] for e in EPISODES}
    added_eps = 0

    for item in WAVE3_EPISODES:
        if item["id"] in existing_ids:
            continue
        qs = item["questions"]
        fmt = item["format"]
        if fmt == "pounce_bounce":
            payload = {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": True,
                "questions": [
                    {
                        "clue": q["clue"],
                        "fundaHint": q.get("fundaHint"),
                        "answer": q["answer"],
                        "aliases": q.get("aliases", []),
                        "videoUrl": f"https://youtu.be/{item['videoId']}",
                    }
                    for q in qs
                ],
            }
            for q in qs:
                BANK["pounceQuestions"].append({
                    "topic": q["topic"],
                    "difficulty": q["difficulty"],
                    "clue": q["clue"],
                    "fundaHint": q.get("fundaHint", ""),
                    "answer": q["answer"],
                    "aliases": q.get("aliases", []),
                    "videoUrl": f"https://youtu.be/{item['videoId']}",
                })
        else:
            payload = {
                "points": 10,
                "wrongPenalty": 5,
                "questions": [
                    {
                        "clue": q["clue"],
                        "answer": q["answer"],
                        "aliases": q.get("aliases", []),
                        "videoUrl": f"https://youtu.be/{item['videoId']}",
                    }
                    for q in qs
                ],
            }
            for q in qs:
                BANK["rapidQuestions"].append({
                    "topic": q["topic"],
                    "difficulty": q["difficulty"],
                    "clue": q["clue"],
                    "answer": q["answer"],
                    "aliases": q.get("aliases", []),
                    "videoUrl": f"https://youtu.be/{item['videoId']}",
                })

        EPISODES.append({
            "id": item["id"],
            "series": item["series"],
            "title": item["title"],
            "format": fmt,
            "difficulty": item["difficulty"],
            "thumbnail": item["thumbnail"],
            "videoId": item["videoId"],
            "panelists": item["panelists"],
            "description": item["description"],
            "source_tag": item["source_tag"],
            "question_count": len(qs),
            "payload": payload,
        })
        added_eps += 1

    # Merge new 4-Clue Connect rounds (deduped by answer)
    existing_connect = {r["answer"].strip().lower() for r in BANK["connectRounds"]}
    for cr in EXTRA_CONNECT_ROUNDS:
        if cr["answer"].strip().lower() not in existing_connect:
            BANK["connectRounds"].append(cr)

    # Deduplicate Pounce & Rapid pools cleanly
    for key in ["pounceQuestions", "rapidQuestions"]:
        seen = set()
        deduped = []
        for q in BANK[key]:
            norm = q["answer"].strip().lower()
            if norm not in seen:
                seen.add(norm)
                deduped.append(q)
        BANK[key] = deduped

    total_clues = (
        sum(len(c["questions"]) for c in BANK["gridCategories"])
        + len(BANK["pounceQuestions"])
        + sum(len(r["clues"]) for r in BANK["connectRounds"])
        + len(BANK["rapidQuestions"])
    )

    by_series = {}
    for e in EPISODES:
        s = e.get("series", "Other")
        by_series[s] = by_series.get(s, 0) + 1

    print(f"Added {added_eps} Wave-3 Episodes!")
    print(f"Series Breakdown: {by_series}")
    print(f"TOTAL EXACT YOUTUBE EPISODES     : {len(EPISODES)}")
    print(f"TOTAL MIX & MATCH VERIFIED CLUES : {total_clues}")

    (REPO_ROOT / "src" / "data" / "question-bank.json").write_text(
        json.dumps(BANK, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    (REPO_ROOT / "src" / "data" / "question-bank.js").write_text(
        "// Auto-generated by tools/build_wave3_specials.py\nexport const QUESTION_BANK = "
        + json.dumps(BANK, indent=2, ensure_ascii=False)
        + ";\n",
        encoding="utf-8",
    )
    (REPO_ROOT / "src" / "data" / "seed-packs.json").write_text(
        json.dumps(EPISODES, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    (REPO_ROOT / "src" / "data" / "exact-episodes.js").write_text(
        "// Auto-generated by tools/build_wave3_specials.py\nexport const EXACT_EPISODES = "
        + json.dumps(EPISODES, indent=2, ensure_ascii=False)
        + ";\n",
        encoding="utf-8",
    )

    hof_path = REPO_ROOT / "src" / "data" / "hall-of-fame.json"
    hof = json.loads(hof_path.read_text(encoding="utf-8"))
    hof["corpusStats"]["extractedPlayablePacks"] = len(EPISODES)
    hof["corpusStats"]["extractedPlayableQuestions"] = total_clues
    hof_path.write_text(json.dumps(hof, indent=2, ensure_ascii=False), encoding="utf-8")

    if APP_DB.exists():
        conn = sqlite3.connect(str(APP_DB))
        for p in EPISODES:
            rich = {
                **p["payload"],
                "videoId": p.get("videoId"),
                "panelists": p.get("panelists"),
                "series": p.get("series"),
                "isExactEpisode": True,
            }
            conn.execute(
                "INSERT OR REPLACE INTO packs (id, title, format, difficulty, thumbnail, description, source_tag, question_count, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '2026-04-20T00:00:00Z')",
                (p["id"], p["title"], p["format"], p["difficulty"], p["thumbnail"], p["description"], p["source_tag"], p["question_count"], json.dumps(rich, ensure_ascii=False)),
            )
        conn.commit()
        print(f"Synced all {len(EPISODES)} Exact Episodes into local backend/kvizzing.db!")


if __name__ == "__main__":
    main()
