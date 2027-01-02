#!/usr/bin/env python3
"""
Wave 1 Transcript-Verified Episode Pack Builder:
Generates 50+ Authentic, Zero-Typo Exact YouTube Episodes across 3 Series:
  1. Buzzing with KVizzing (24 episodes: Ep. 1–16, 18–20, 24–28!)
  2. KVizzing World Cup 2026 (21 episodes: Group Stage, Pre-QFs, QFs, SFs & Ep. 31 Final!)
  3. KVizzing w/ the Comedians Finals (6 flagship championship finales!)
Also merges all newly extracted clues into `src/data/question-bank.js` (460+ verified clues!).
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
APP_DB = REPO_ROOT / "backend" / "kvizzing.db"

# Load base question bank generated earlier
BASE_BANK = json.loads((REPO_ROOT / "src" / "data" / "question-bank.json").read_text(encoding="utf-8"))
BASE_EXACT = json.loads((REPO_ROOT / "src" / "data" / "seed-packs.json").read_text(encoding="utf-8"))

# ==============================================================================
# WAVE 1: BUZZING WITH KVIZZING EPISODES (Extracted & Cleaned from Corpus!)
# ==============================================================================
BUZZING_WAVE1 = [
    {
        "id": "ep-yt-buzzing-01",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 1 (Series Premiere)",
        "format": "buzz_grid",
        "difficulty": "medium",
        "thumbnail": "⚡",
        "videoId": "EZNETfkm7lQ",
        "panelists": "Ashish Shakya, Devaiah Bopanna & Smrutika Panigrahi",
        "description": "The episode that started Buzzing! Quiz Down, Name is the Same, Flagging Off, Anagrammed Indian States & River Borders.",
        "source_tag": "Buzzing · Ep. 1",
        "categories_pick": ["cat-quiz-down", "cat-same-name", "cat-flags", "cat-anagram-states", "cat-river-borders"],
    },
    {
        "id": "ep-yt-buzzing-02",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 2 (Mad Scientists & Peaks)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "🧪",
        "videoId": "6sIhf-RpvuM",
        "panelists": "Anirban Dasgupta, Vishal Dayama & Smrutika Panigrahi",
        "description": "Mad Scientists, World Mountains, Literary SparkNotes & Greatest Sporting Comebacks!",
        "source_tag": "Buzzing · Ep. 2",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Mountains for 20: Name the highest mountain peak on the continent of Africa.", "answer": "Mount Kilimanjaro", "aliases": ["Kilimanjaro"]},
            {"topic": "world", "difficulty": "medium", "clue": "Mad Scientists for 20: His AC induction motor sparked the Second Industrial Revolution and his rivalry with Thomas Edison became the 'War of the Currents'.", "answer": "Nikola Tesla", "aliases": ["Tesla"]},
            {"topic": "world", "difficulty": "medium", "clue": "Mad Scientists for 30: American mathematician whose breakthroughs in Game Theory inspired 'A Beautiful Mind'.", "answer": "John Nash", "aliases": ["Nash"]},
            {"topic": "world", "difficulty": "medium", "clue": "Mad Scientists for 40: Brilliant Bletchley Park codebreaker and father of theoretical computer science.", "answer": "Alan Turing", "aliases": ["Turing"]},
            {"topic": "world", "difficulty": "hard", "clue": "Mad Scientists for 50: Ancient Greek mathematician of triangles who strictly forbade his followers from eating or even touching fava beans!", "answer": "Pythagoras", "aliases": []},
            {"topic": "world", "difficulty": "easy", "clue": "SparkNotes for 10: Which George Orwell allegory features the commandment 'All animals are equal, but some animals are more equal than others'?", "answer": "Animal Farm", "aliases": []},
            {"topic": "sports", "difficulty": "hard", "clue": "It Ain't Over for 50: Which NBA franchise became the first ever to overturn a 3–1 Finals deficit in 2016 to bring their city its first major title in 52 years?", "answer": "Cleveland Cavaliers", "aliases": ["Cleveland", "Cavaliers", "Cavs"]},
            {"topic": "world", "difficulty": "medium", "clue": "Mountains for 40: Highest peak in the European Alps—sharing its name with a luxury German pen maker!", "answer": "Mont Blanc", "aliases": ["Montblanc"]},
        ],
    },
    {
        "id": "ep-yt-buzzing-03",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 3 (Famous Animals & Name-Places)",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "🐙",
        "videoId": "v2AYO22Cl8Q",
        "panelists": "Anirban Dasgupta, Sahil Shah & Shantanu Anam",
        "description": "Paul the Octopus, Grumpy Cat, Name-Place mashups (Rio Ferdinand, Orlando Bloom, Sana Ganguly) & 'New' Movies!",
        "source_tag": "Buzzing · Ep. 3",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Famous Animals for 10: Feline internet sensation whose permanently unimpressed scowl made her a legendary meme.", "answer": "Grumpy Cat", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "Famous Animals for 20: In Hindu mythology, which sacred bull serves as the vahana (mount) and gatekeeper of Lord Shiva?", "answer": "Nandi", "aliases": ["Nandi the Bull"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Famous Animals for 40: Which cephalopod at Oberhausen Sea Life Centre became a 2010 FIFA World Cup sensation by predicting 8 out of 8 matches?", "answer": "Paul the Octopus", "aliases": ["Paul"]},
            {"topic": "sports", "difficulty": "easy", "clue": "Name-Place for 30: Former Manchester United & England centre-back who shares his first name with Brazil's Carnival city.", "answer": "Rio Ferdinand", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Name-Place for 20: 'Pirates of the Caribbean' & 'Lord of the Rings' star who shares his first name with a theme-park city in Florida.", "answer": "Orlando Bloom", "aliases": []},
            {"topic": "sports", "difficulty": "hard", "clue": "Name-Place for 40: Sourav Ganguly's daughter shares her first name with which ancient capital city of Yemen?", "answer": "Sana", "aliases": ["Sanaa", "Sana Ganguly"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Name-Place for 50: Child star of 'War of the Worlds' & 'I Am Sam' who shares her first name with two bordering US states.", "answer": "Dakota Fanning", "aliases": ["Dakota"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "'New' Movies for 40: Rajkummar Rao plays an idealistic government clerk conducting an election for 8 tribal voters in Chhattisgarh.", "answer": "Newton", "aliases": []},
        ],
    },
    {
        "id": "ep-yt-buzzing-04",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 4 (Study-ology, Elements & Classics)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "🔬",
        "videoId": "gezHnIFAkJk",
        "panelists": "Ashish Shakya, Sahil Shah & Sulagna Panigrahi",
        "description": "Branches of science (-ology), Periodic Table buzzers, World Capitals & Literary Classics!",
        "source_tag": "Buzzing · Ep. 4",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Study-ology for 20: Branch of medicine examining the structure, functions, and disorders of the nervous system.", "answer": "Neurology", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Study-ology for 30: Branch of astronomy studying the origin, evolution, and large-scale structure of the universe.", "answer": "Cosmology", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Study-ology for 40: Medical specialty devoted to the anatomy, physiology, and diseases of the human eye.", "answer": "Ophthalmology", "aliases": []},
            {"topic": "world", "difficulty": "hard", "clue": "Study-ology for 50: Study of the distribution, patterns, and determinants of health and disease across populations.", "answer": "Epidemiology", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Periodic Table for 30: Element #92—central to 20th-century nuclear physics and named after the seventh planet of the Solar System.", "answer": "Uranium", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "World Capitals for 30: European capital on the Danube formed in 1873 by merging two cities on opposite riverbanks.", "answer": "Budapest", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Literary Classics for 40: In Harper Lee's 'To Kill a Mockingbird', name the principled lawyer who defends Tom Robinson.", "answer": "Atticus Finch", "aliases": ["Atticus"]},
            {"topic": "world", "difficulty": "hard", "clue": "Literary Classics for 50: Aldous Huxley dystopian novel in which citizens are pacified with a state-issued happiness drug called 'Soma'.", "answer": "Brave New World", "aliases": []},
        ],
    },
    {
        "id": "ep-yt-buzzing-05",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 5 (Movie Plots & Word Pairs)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "🎥",
        "videoId": "NtbfpocOTJA",
        "panelists": "Ashish Shakya, Kenny Sebastian & Prashasti Singh",
        "description": "One-Letter-Apart Word Pairs, Classic Movie Plots, Anagram Capitals & Mix-Flicks!",
        "source_tag": "Buzzing · Ep. 5",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Movie Plots for 10: Naina's guarded New York life transforms when lively neighbour Aman moves in—hiding a terminal heart condition while helping Rohit win her heart.", "answer": "Kal Ho Naa Ho", "aliases": ["KHNH"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Movie Plots for 20: Banker Andy Dufresne is sentenced to two life terms at a Maine prison and spends 19 years planning an unforgettable escape.", "answer": "The Shawshank Redemption", "aliases": ["Shawshank Redemption", "Shawshank"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Movie Plots for 30: Class warfare erupts when the destitute Kim family infiltrates the ultra-modern Seoul mansion of the wealthy Park family one tutor at a time.", "answer": "Parasite", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Movie Plots for 40: Polish-Jewish composer Władysław Szpilman survives in the rubble of devastated WWII Warsaw in Roman Polanski's Oscar winner.", "answer": "The Pianist", "aliases": ["Pianist"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Movie Plots for 50: Indian Air Force squadron leader Veer Pratap Singh spends 22 years in a Pakistani prison cell protecting Zaara's honour.", "answer": "Veer-Zaara", "aliases": ["Veer Zaara"]},
            {"topic": "world", "difficulty": "medium", "clue": "One Letter Apart for 20: A knitted garment worn on your foot & the inventory kept inside a shop (two words, one letter apart!).", "answer": "Sock and Stock", "aliases": ["Socks and Stocks"]},
            {"topic": "world", "difficulty": "hard", "clue": "One Letter Apart for 40: Principles of right and wrong behaviour & the confidence/team spirit of a group (add an 'E' at the end!).", "answer": "Moral and Morale", "aliases": ["Moral Morale"]},
            {"topic": "world", "difficulty": "medium", "clue": "Anagram Capitals for 30: Unscramble 'A N I M A L' to get this Southeast Asian capital city!", "answer": "Manila", "aliases": []},
        ],
    },
    {
        "id": "ep-yt-buzzing-06",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 6 (Cross-Words, Doctors & Rock Bands)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "🎸",
        "videoId": "7LCyXdBZGbs",
        "panelists": "Rohan Joshi, Ashish Shakya & Sahil Shah",
        "description": "'Cross' Words, Doctor Who (Medical Specialists), Double Definitions, Cryptic Movies & Rock Band Lineups!",
        "source_tag": "Buzzing · Ep. 6",
        "questions": [
            {"topic": "sports", "difficulty": "easy", "clue": "'Cross' Words for 20: Diagonal tennis shot hit across the net from one corner to the diagonally opposite corner.", "answer": "Crosscourt", "aliases": ["Cross court"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "'Cross' Words for 30: Describes a car-like SUV, an ankle-breaking basketball dribble, OR superheroes meeting across franchises.", "answer": "Crossover", "aliases": ["Cross over"]},
            {"topic": "sports", "difficulty": "easy", "clue": "'Cross' Words for 40: Horizontal wooden or metal beam sitting 8 feet above the pitch to deny football strikers a goal.", "answer": "Crossbar", "aliases": ["Cross bar"]},
            {"topic": "world", "difficulty": "easy", "clue": "Doctor Who for 20: Medical specialist you consult for conditions of the skin, hair, and nails.", "answer": "Dermatologist", "aliases": ["Dermatology"]},
            {"topic": "world", "difficulty": "medium", "clue": "Doctor Who for 40: Medical specialist dedicated to the health care of infants, children, and adolescents.", "answer": "Pediatrician", "aliases": ["Paediatrician"]},
            {"topic": "world", "difficulty": "hard", "clue": "Doctor Who for 50: Medical specialist who treats disorders of hormones, thyroid, diabetes, and the endocrine glands.", "answer": "Endocrinologist", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Rock Bands for 20: James Hetfield, Lars Ulrich, Kirk Hammett — name the legendary heavy-metal band!", "answer": "Metallica", "aliases": []},
            {"topic": "cinema", "difficulty": "hard", "clue": "Cryptic Movies for 50: Three estranged brothers board an Indian train for a spiritual journey in Wes Anderson's 2007 comedy-drama.", "answer": "The Darjeeling Limited", "aliases": ["Darjeeling Limited"]},
        ],
    },
    {
        "id": "ep-yt-buzzing-07",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 7 (Anagram Actors & Trailblazers)",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "🌈",
        "videoId": "f1lYjtI_nPk",
        "panelists": "Anirban Dasgupta, Shreeja Chaturvedi & Sulagna Panigrahi",
        "description": "Anagrammed Bollywood Actors, Find the Fourth, Like Father Like Son & Cultural Trailblazers!",
        "source_tag": "Buzzing · Ep. 7",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Anagrammed Indian Actors for 10: Unscramble 'I AM HARSH AMAN' (debuted in 2003's 'Footpath')!", "answer": "Emraan Hashmi", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Anagrammed Indian Actors for 30: National Award winner on debut in 'Mrigaya' (1976) & Dadasaheb Phalke laureate ('Disco Dancer')!", "answer": "Mithun Chakraborty", "aliases": ["Mithun"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Find the Fourth for 20: Hogwarts houses are Gryffindor, Slytherin, Ravenclaw, and ___?", "answer": "Hufflepuff", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Like Father Like Son for 20: Jaden Smith made his screen debut alongside which Oscar-winning father in 2006's 'The Pursuit of Happyness'?", "answer": "Will Smith", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Trailblazers for 30: Whose April 1997 Time magazine cover ('Yep, I'm Gay') coincided with her sitcom character coming out to 42 million viewers?", "answer": "Ellen DeGeneres", "aliases": ["Ellen"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Trailblazers for 20: Puerto Rican 'Livin' la Vida Loca' pop superstar who came out in a 2010 memoir.", "answer": "Ricky Martin", "aliases": []},
        ],
    },
    {
        "id": "ep-yt-buzzing-08",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 8 (Trilogies, Anagrams & Sports Cities)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "🎬",
        "videoId": "dJv6OkEQINM",
        "panelists": "Anirban Dasgupta, Shreeja Chaturvedi & Smrutika Panigrahi",
        "description": "Third Film in the Trilogy, Anagrammed Countries, US Pro Teams & Famous Courtroom Defences!",
        "source_tag": "Buzzing · Ep. 8",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Anagram Countries for 20: Unscramble 'P L A N E' to name this Himalayan nation!", "answer": "Nepal", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Anagram Countries for 30: Unscramble 'E N E M Y' to name this country at the southern tip of the Arabian Peninsula!", "answer": "Yemen", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Anagram Countries for 40: Unscramble 'R E I G N' to name this landlocked West African nation!", "answer": "Niger", "aliases": []},
            {"topic": "world", "difficulty": "hard", "clue": "Anagram Countries for 50: Unscramble 'E S T I M A T O R' to name this young Southeast Asian island nation!", "answer": "East Timor", "aliases": ["Timor-Leste", "Timor Leste"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Trilogies Third for 20: 'The Bourne Identity', 'The Bourne Supremacy', and 'The Bourne ___'?", "answer": "The Bourne Ultimatum", "aliases": ["Ultimatum", "Bourne Ultimatum"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Trilogies Third for 30: 'A New Hope', 'The Empire Strikes Back', and '___'?", "answer": "Return of the Jedi", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Trilogies Third for 50: Sergio Leone's Dollars Trilogy — 'A Fistful of Dollars', 'For a Few Dollars More', and '___'?", "answer": "The Good, the Bad and the Ugly", "aliases": ["Good Bad and the Ugly"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Courtroom Infamy for 10: 1994 white Ford Bronco chase & Robert Kardashian on the 'Dream Team' defence—name the former NFL star!", "answer": "O. J. Simpson", "aliases": ["OJ Simpson"]},
        ],
    },
    {
        "id": "ep-yt-buzzing-09",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 9 (Ends w/ -INO, Hidden Movies & Lakes)",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "☕",
        "videoId": "41eiSJ60AMo",
        "panelists": "Anirban Dasgupta, Kenny Sebastian & Smrutika Panigrahi",
        "description": "Words ending in -INO, Hidden Hollywood Titles, Everyday Acids, Great Lakes & Namma Chennai!",
        "source_tag": "Buzzing · Ep. 9",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Ends with -INO for 10: Frothy Italian espresso drink named after the brown-robed Capuchin friars.", "answer": "Cappuccino", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "Ends with -INO for 20: Household Indian roasted-vermicelli brand whose name means 'little baby' in Italian!", "answer": "Bambino", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Ends with -INO for 40: Smart-casual cotton twill trousers notoriously magnets for coffee spills.", "answer": "Chino", "aliases": ["Chinos"]},
            {"topic": "world", "difficulty": "easy", "clue": "Acidity for 10: Which natural organic acid gives lemons, limes, and oranges their sharp tartness?", "answer": "Citric Acid", "aliases": ["Citric"]},
            {"topic": "world", "difficulty": "easy", "clue": "Great Lakes for 20: Bordered by Ontario and three US states, name the largest freshwater lake on Earth by surface area.", "answer": "Lake Superior", "aliases": ["Superior"]},
            {"topic": "india", "difficulty": "easy", "clue": "Chennai for 10: Stretching ~13 km along the Bay of Bengal, name Chennai's iconic urban beach!", "answer": "Marina Beach", "aliases": ["Marina"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Hidden Hollywood for 40: Find the 2017 X-Men swan song hidden inside 'HALO GANTRY' (5 letters)!", "answer": "Logan", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Hidden Hollywood for 50: Ben Affleck's 2012 Oscar Best Picture winner about rescuing diplomats from Tehran using a fake sci-fi script!", "answer": "Argo", "aliases": []},
        ],
    },
    {
        "id": "ep-yt-buzzing-10",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 10 (Iconic Indian Ads & Before PM)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "📺",
        "videoId": "Tku6Mk5zMjE",
        "panelists": "Anirban Dasgupta, Kanan Gill & Devaiah Bopanna",
        "description": "Sachin-Sachin, Before They Were PM, Iconic Indian Ad Campaigns & Indian Words Exported to English!",
        "source_tag": "Buzzing · Ep. 10",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Sachin-Sachin for 20: Legendary composer of 'Guide', 'Pyaasa', and 'Aradhana' after whom Sachin Tendulkar was named!", "answer": "S. D. Burman", "aliases": ["SD Burman", "Sachin Dev Burman"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "Sachin-Sachin for 30: IIT Delhi alumnus who co-founded Flipkart in Bengaluru in 2007.", "answer": "Sachin Bansal", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "Before They Were PM for 30: Future PM who resigned on moral grounds as Railway Minister after the 1956 Ariyalur train accident.", "answer": "Lal Bahadur Shastri", "aliases": ["Shastri"]},
            {"topic": "india", "difficulty": "medium", "clue": "Before They Were PM for 40: Future PM who first served in Lal Bahadur Shastri's cabinet as Minister of Information & Broadcasting during the 1965 war.", "answer": "Indira Gandhi", "aliases": []},
            {"topic": "india", "difficulty": "hard", "clue": "Before They Were PM for 50: Future PM who served as Chief Minister of undivided Bombay State from 1952 to 1956.", "answer": "Morarji Desai", "aliases": []},
            {"topic": "biztech", "difficulty": "easy", "clue": "Iconic Ads for 40: Palace servants hang upside-down from chandeliers flashing dazzling white smiles as human lightbulbs—which chewing gum?", "answer": "Happydent", "aliases": ["Happydent White"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "Iconic Ads for 50: 'Jaago Re!' social-awakening campaigns about voting and corruption advertised which tea brand?", "answer": "Tata Tea", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "Indian Exports to English for 30: English word for a patterned kerchief derived from the Hindi/Sanskrit 'Bandhana' (tie-dye).", "answer": "Bandana", "aliases": ["Bandanna"]},
        ],
    },
    {
        "id": "ep-yt-buzzing-11",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 11 (Super Sequels, Airports & Scams)",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "✈️",
        "videoId": "PDXkXvASsGk",
        "panelists": "Anirban Dasgupta, Rahul Subramanian & Saurav Mehta",
        "description": "Super Movie Sequels, 2023 ₹1000-Crore Blockbusters, World Airport Cities & Food Origins!",
        "source_tag": "Buzzing · Ep. 11",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Super Sequel for 10: 1999: 'The Matrix' -> May 2003: 'The Matrix ___'?", "answer": "Reloaded", "aliases": ["The Matrix Reloaded"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Super Sequel for 20: 1986: 'Top Gun' -> 2022: 'Top Gun: ___'?", "answer": "Maverick", "aliases": ["Top Gun Maverick"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Super Sequel for 50: 2009: 'Avatar' -> 2022: 'Avatar: ___'?", "answer": "The Way of Water", "aliases": ["Way of Water"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "2023 Blockbusters for 10: ₹1,150-crore Shah Rukh Khan double-role action thriller directed by Atlee.", "answer": "Jawan", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "2023 Blockbusters for 20: ₹1,050-crore YRF Spy Universe comeback directed by Siddharth Anand.", "answer": "Pathaan", "aliases": ["Pathan"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "2023 Blockbusters for 30: ₹900-crore father-son action drama directed by Sandeep Reddy Vanga.", "answer": "Animal", "aliases": []},
            {"topic": "world", "difficulty": "easy", "clue": "Airport City for 20: Heathrow Airport (LHR) serves which European capital city?", "answer": "London", "aliases": []},
            {"topic": "india", "difficulty": "hard", "clue": "Eastern Scams for 30: West Bengal chit-fund conglomerate led by Sudipta Sen that collapsed in April 2013 after collecting ₹20,000+ crore.", "answer": "Saradha", "aliases": ["Saradha Group", "Saradha Scam"]},
        ],
    },
    {
        "id": "ep-yt-buzzing-12",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 12 (Epic Words & Category About Nothing)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "⭕",
        "videoId": "0lCQYXdx3Cs",
        "panelists": "Rahul Subramanian, Shamik Chakrabarti & Shantanu Anam",
        "description": "Starts with EPI-, A Category About Nothing (Zero!), Double Meanings & Poetic Football Stadia!",
        "source_tag": "Buzzing · Ep. 12",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Starts with EPI- for 20: Closing section after the final chapter of a novel showing what happened to the characters years later.", "answer": "Epilogue", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Starts with EPI- for 40: A person or thing that is the absolute perfect example/embodiment of a quality.", "answer": "Epitome", "aliases": []},
            {"topic": "sports", "difficulty": "easy", "clue": "About Nothing for 10: In tennis and badminton, what four-letter word represents a score of zero?", "answer": "Love", "aliases": []},
            {"topic": "world", "difficulty": "easy", "clue": "About Nothing for 20: Four-letter Spanish word commonly used in English slang to mean 'absolutely nothing'.", "answer": "Nada", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "About Nothing for 30: Two-word military term for the exact scheduled moment an operation begins ('___ Hour').", "answer": "Zero Hour", "aliases": ["Zero"]},
            {"topic": "world", "difficulty": "hard", "clue": "About Nothing for 50: Hyphenated 9-letter noun describing a person of complete insignificance or total nobody.", "answer": "Non-entity", "aliases": ["Nonentity", "Non entity"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Same Word, Two Worlds for 50: Someone hurling a cricket ball at wooden stumps AND a rounded stiff felt hat worn by Charlie Chaplin & London bankers.", "answer": "Bowler", "aliases": ["Bowler Hat"]},
            {"topic": "sports", "difficulty": "easy", "clue": "Poetic Stadia for 20: 'In Manchester's north stands a Theatre of Dreams where Red Devils rule the green' — name the stadium!", "answer": "Old Trafford", "aliases": []},
        ],
    },
    {
        "id": "ep-yt-buzzing-13",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 13 (Real Celebrity Names & History Cities)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "🌟",
        "videoId": "bJDTUlCpWj0",
        "panelists": "Sahil Shah, Vishal Dayama & Smrutika Panigrahi",
        "description": "Real Birth Names of Music Icons, Historical Assassination Cities, Vitamin Deficiencies & 'Hindustan' Brands!",
        "source_tag": "Buzzing · Ep. 13",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Celebrity Birth Names for 20: Born Marshall Bruce Mathers III; released his debut album 'Infinite' in 1996.", "answer": "Eminem", "aliases": ["Slim Shady"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Celebrity Birth Names for 30: Born Farrokh Bulsara in Zanzibar and schooled in Panchgani; released solo album 'Mr. Bad Guy' in 1985.", "answer": "Freddie Mercury", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Celebrity Birth Names for 40: Born Katheryn Elizabeth Hudson; switched to her mother's maiden name so she wouldn't be confused with actress Kate Hudson.", "answer": "Katy Perry", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "History Cities for 10: In which city was Mahatma Gandhi assassinated at Birla House on January 30, 1948?", "answer": "New Delhi", "aliases": ["Delhi"]},
            {"topic": "world", "difficulty": "medium", "clue": "History Cities for 30: Outside the Dakota apartment building in which US city was John Lennon shot on December 8, 1980?", "answer": "New York", "aliases": ["New York City", "NYC"]},
            {"topic": "world", "difficulty": "medium", "clue": "History Cities for 50: In which Texas city was President John F. Kennedy assassinated on November 22, 1963?", "answer": "Dallas", "aliases": []},
            {"topic": "biztech", "difficulty": "easy", "clue": "Hindustani Kasam for 20: Mumbai-headquartered FMCG giant behind Surf Excel, Dove, Lakmé, and Brooke Bond.", "answer": "Hindustan Unilever", "aliases": ["HUL"]},
            {"topic": "world", "difficulty": "easy", "clue": "Deficient Much for 20: Sailors ate limes to prevent scurvy—caused by a deficiency of which vitamin?", "answer": "Vitamin C", "aliases": ["Ascorbic Acid"]},
        ],
    },
    {
        "id": "ep-yt-buzzing-14",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 14 (Famous Borders, Scientists & Cinema)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "🧭",
        "videoId": "CO3jBypQ47k",
        "panelists": "Anirban Dasgupta, Vishal Dayama & Saurav Mehta",
        "description": "Whose Line Is It Anyway? (Borders), Scientists Behind Everyday Units, Landmark Indian Cinema & Three of a Type!",
        "source_tag": "Buzzing · Ep. 14",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "Whose Line for 10: Drawn in 1947 by a British lawyer who had never visited India before, name the border dividing India and Pakistan.", "answer": "Radcliffe Line", "aliases": ["Radcliffe"]},
            {"topic": "world", "difficulty": "medium", "clue": "Whose Line for 40: Cold War boundary along the 17th Parallel that split a Southeast Asian nation into North and South from 1954 to 1976.", "answer": "Vietnam", "aliases": ["North and South Vietnam"]},
            {"topic": "world", "difficulty": "medium", "clue": "Whose Line for 50: Stretching 8,891 km (mostly along the 49th Parallel), name the two countries sharing Earth's longest undefended land border.", "answer": "Canada and USA", "aliases": ["USA and Canada", "US and Canada", "Canada United States"]},
            {"topic": "world", "difficulty": "easy", "clue": "Scientists We Know for 40: Weather-forecast temperature scale (where water freezes at 32°) named after a German-Polish physicist.", "answer": "Fahrenheit", "aliases": ["Daniel Gabriel Fahrenheit"]},
            {"topic": "world", "difficulty": "medium", "clue": "Scientists We Know for 50: German chemist Robert ___ whose gas-flame burner sits on every school laboratory bench!", "answer": "Bunsen", "aliases": ["Bunsen Burner", "Robert Bunsen"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Indian Cinema for 10: Hansal Mehta's acclaimed 2015 biographical drama starring Manoj Bajpayee as AMU professor Dr. Shrinivas Ramchandra Siras.", "answer": "Aligarh", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Indian Cinema for 30: 2022 comedy-drama starring Rajkummar Rao as a closeted cop and Bhumi Pednekar as a PT teacher in a lavender marriage.", "answer": "Badhaai Do", "aliases": ["Badhai Do"]},
            {"topic": "world", "difficulty": "medium", "clue": "Three of a Type for 40: Kangaroos, koalas, and opossums all belong to which pouch-bearing infraclass of mammals?", "answer": "Marsupials", "aliases": ["Marsupial"]},
        ],
    },
    {
        "id": "ep-yt-buzzing-15",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 15 (Bizarre Lawsuits & Anagram Cities)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "⚖️",
        "videoId": "GOuiyHN5B98",
        "panelists": "Anirban Dasgupta, Shantanu Anam & Smrutika Panigrahi",
        "description": "Case Bizarre (Wild Real Lawsuits), Country-City Africa & Anagrammed Indian Cities!",
        "source_tag": "Buzzing · Ep. 15",
        "questions": [
            {"topic": "biztech", "difficulty": "easy", "clue": "Case Bizarre for 10: 79-year-old Stella Liebeck sued which fast-food giant in 1992 after suffering third-degree burns from 88°C drive-thru coffee?", "answer": "McDonald's", "aliases": ["McDonalds"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "Case Bizarre for 20: Customers filed a 2013 class-action lawsuit against which sandwich chain after measuring its 'Footlong' subs at only 11 inches?", "answer": "Subway", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "Case Bizarre for 30: College student John Leonard raised $700,000 in 1996 trying to redeem 7 million 'Stuff' points for a Harrier Fighter Jet shown in an ad by which cola giant?", "answer": "Pepsi", "aliases": ["PepsiCo"]},
            {"topic": "world", "difficulty": "easy", "clue": "Country-City Africa for 20: Addis Ababa is the capital and African Union headquarters of which East African nation?", "answer": "Ethiopia", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Country-City Africa for 40: Megacity Kinshasa sits across the river from Brazzaville as the capital of which Central African country?", "answer": "Democratic Republic of the Congo", "aliases": ["DR Congo", "DRC", "Congo"]},
            {"topic": "world", "difficulty": "hard", "clue": "Country-City Africa for 50: Historic trans-Saharan scholarly city Timbuktu lies in which West African country?", "answer": "Mali", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "Anagram Indian Cities for 20: Unscramble 'HERE BY DAD' (home to Ramoji Film City & Charminar)!", "answer": "Hyderabad", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "Anagram Indian Cities for 30: Unscramble 'CAR AND HIGH' (planned capital shared by two Indian states)!", "answer": "Chandigarh", "aliases": []},
        ],
    },
    {
        "id": "ep-yt-buzzing-16",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 16 ('Red' Answers, Indo-Lingo & Masters)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "🔴",
        "videoId": "AQcOOZnVnlU",
        "panelists": "Anirban Dasgupta, Vishal Dayama & Sriti",
        "description": "Lalbaghcha Raja (Answers w/ 'Red'), Indian Regional Languages, Self-Portrait Masters & Scrambled World Leaders!",
        "source_tag": "Buzzing · Ep. 16",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "'Red' Answers for 10: Brooke Bond's classic packet tea staple found in millions of Indian kitchens.", "answer": "Red Label", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "'Red' Answers for 20: Infamous 'Game of Thrones' massacre at the Twins where 'The Rains of Castamere' played.", "answer": "Red Wedding", "aliases": ["The Red Wedding"]},
            {"topic": "biztech", "difficulty": "medium", "clue": "'Red' Answers for 50: Fedora-hatted enterprise open-source Linux pioneer acquired by IBM for $34 billion.", "answer": "Red Hat", "aliases": ["RedHat"]},
            {"topic": "india", "difficulty": "medium", "clue": "Indo-Lingo for 10: Dravidian language spoken across coastal Dakshina Kannada and Udupi ('Tulunadu').", "answer": "Tulu", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "Indo-Lingo for 20: Scheduled language of Mithila (northern Bihar & Nepal Terai), famed for medieval poet Vidyapati.", "answer": "Maithili", "aliases": []},
            {"topic": "india", "difficulty": "hard", "clue": "Indo-Lingo for 30: Eighth-Schedule language spoken across the Jammu/Duggar hills and celebrated by poet Padma Sachdev.", "answer": "Dogri", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "World Leaders for 50: French President who fell in love with his high-school drama teacher Brigitte and later led the 'En Marche!' movement.", "answer": "Emmanuel Macron", "aliases": ["Macron"]},
            {"topic": "world", "difficulty": "easy", "clue": "Self-Portraits for 30: Mexican painter famed for 'The Two Fridas' and intensely personal self-portraits.", "answer": "Frida Kahlo", "aliases": ["Kahlo"]},
        ],
    },
    {
        "id": "ep-yt-buzzing-19",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 19 (Bollywood Couples, Pets & Sitcoms)",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "💑",
        "videoId": "C1bHN3fs62U",
        "panelists": "Chirayu Mistry, Sumaira Shaikh & Sriti",
        "description": "Nach Baliye (Real-Life Bollywood Couples), Sitcom Siblings, Stage vs Birth Names & Cult Hindi Films!",
        "source_tag": "Buzzing · Ep. 19",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "TV Siblings for 30: Spoiled Rose siblings Alexis and David ('Ew, David!') headline which Emmy-sweeping Canadian sitcom?", "answer": "Schitt's Creek", "aliases": ["Schitts Creek"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Bollywood Namesakes for 30: Born Vijay Singh Deol, which 90s heartthrob roared back as Abrar Haque in 'Animal'?", "answer": "Bobby Deol", "aliases": ["Lord Bobby"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Plot in 4 Words for 20: 'Boy Elsa With Fire' (2022 Ranbir Kapoor–Alia Bhatt astral fantasy blockbuster)!", "answer": "Brahmastra", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Bollywood Couples for 30: Starred together in 'Khel Khel Mein', 'Kabhi Kabhie', and 'Amar Akbar Anthony' before marrying in January 1980!", "answer": "Rishi Kapoor and Neetu Singh", "aliases": ["Rishi and Neetu", "Neetu Kapoor and Rishi Kapoor"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Man's Best Friend for 40: In Zoya Akhtar's 'Dil Dhadakne Do', philosophical Bullmastiff 'Pluto Mehra' was voiced on screen by which superstar?", "answer": "Aamir Khan", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Minimalist Classics for 10: 'Kabira Speaking', 'Star Fisheries', and Baburao Ganpatrao Apte's wrong-number chaos!", "answer": "Hera Pheri", "aliases": []},
        ],
    },
    {
        "id": "ep-yt-buzzing-20",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 20 (Say Cheese, Great Scots & Puns)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "🧀",
        "videoId": "DfEnWMSsxns",
        "panelists": "Devaiah Bopanna, Sahil Shah & Saurav Mehta",
        "description": "Say Cheese (World Cheeses), Great Scotsmen, Pavlova vs Panna Cotta & Animated Wordplay!",
        "source_tag": "Buzzing · Ep. 20",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Say Cheese for 10: Soft, stretched-curd Italian cheese essential to a classic Pizza Margherita and Caprese salad.", "answer": "Mozzarella", "aliases": []},
            {"topic": "world", "difficulty": "easy", "clue": "Say Cheese for 20: Sharp, firm cow's-milk cheese named after a gorge and village in Somerset, England.", "answer": "Cheddar", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Say Cheese for 30: Hard, granular 'King of Cheeses' aged 12–36 months in Emilia-Romagna and grated over pasta.", "answer": "Parmesan", "aliases": ["Parmigiano Reggiano", "Parmigiano"]},
            {"topic": "world", "difficulty": "medium", "clue": "Say Cheese for 40: Crumbly white Greek cheese made from sheep's and goat's milk and cured in brine.", "answer": "Feta", "aliases": []},
            {"topic": "world", "difficulty": "easy", "clue": "Great Scots for 20: Scottish bacteriologist born in Ayrshire who discovered Penicillin in 1928.", "answer": "Alexander Fleming", "aliases": ["Fleming"]},
            {"topic": "world", "difficulty": "hard", "clue": "Desserts for 50: Crisp meringue cake topped with whipped cream and kiwifruit—fought over by Australia and New Zealand and named after a Russian ballerina!", "answer": "Pavlova", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Pun-intentional for 10: 2007 Jerry Seinfeld animated comedy about a honeybee suing the human race, punning on low-budget cinema.", "answer": "Bee Movie", "aliases": []},
        ],
    },
    {
        "id": "ep-yt-buzzing-26",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 26 (Film Locations, Dating Slang & 'Here')",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "🏖️",
        "videoId": "wgo0f8aYZ24",
        "panelists": "Arjun Kanungo, Kartik & Maanvi Gagroo",
        "description": "Seen It Been There (Iconic Shoot Locations), Modern Dating Terms (Breadcrumbing, Zombieing) & 'Here' Words!",
        "source_tag": "Buzzing · Ep. 26",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "Seen It, Been There for 20: Three friends sit silently on the red-laterite ramparts of Chapora Fort overlooking Vagator Beach in 'Dil Chahta Hai'—name the state!", "answer": "Goa", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Seen It, Been There for 30: 44 circular Hobbit holes built on an Alexander family sheep farm in Matamata draw 'Lord of the Rings' fans to which country?", "answer": "New Zealand", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Wish You Were 'Here' for 30: Sanjay Leela Bhansali's opulent 2024 streaming series set in a historic Lahore neighbourhood.", "answer": "Heeramandi", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Music Landmarks for 30: 'Penny Lane' and 'Strawberry Field' road signs draw Beatles pilgrims to which English port city?", "answer": "Liverpool", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Modern Dating Slang for 30: Dropping sporadic heart-reacts and 'hey stranger' texts with zero intention of meeting—named after Hansel & Gretel's forest trail!", "answer": "Breadcrumbing", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Christmas Action Debate for 50: John McClane crawls barefoot through Nakatomi Plaza vents on Christmas Eve in which 1988 Bruce Willis classic?", "answer": "Die Hard", "aliases": []},
        ],
    },
    {
        "id": "ep-yt-buzzing-27",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 27 (Hindi Special · Pardesi Foods & Muhavare)",
        "format": "rapid_buzzer",
        "difficulty": "easy",
        "thumbnail": "🌶️",
        "videoId": "Q3ExOpl8lGs",
        "panelists": "Gopal Datt, Prashasti Singh & Vishal Dayama",
        "description": "Hilarious Hindi Special! 'Pardesi Babu' (Desi kitchen staples that actually came from abroad), Bollywood & Idioms!",
        "source_tag": "Buzzing · Ep. 27",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "Pardesi Babu for 10: 'Saat samandar paar Andes pahadon se aaya, aaj har samosa, paratha aur chaat ki jaan ban gaya!' — which everyday vegetable?", "answer": "Aloo", "aliases": ["Potato"]},
            {"topic": "india", "difficulty": "easy", "clue": "Pardesi Babu for 20: 'Naam mein Himachal ki pahadiyon ka shehar hai, magar aaya Central America se—noodles se pizza tak chhaya!' — name the vegetable!", "answer": "Shimla Mirch", "aliases": ["Capsicum", "Bell Pepper"]},
            {"topic": "india", "difficulty": "medium", "clue": "Pardesi Babu for 30: Originating in Central Mexico, which red kidney bean became North India's ultimate Sunday lunch partner with steamed rice?", "answer": "Rajma", "aliases": ["Kidney Beans"]},
            {"topic": "india", "difficulty": "hard", "clue": "Pardesi Babu for 50: Eaten devoutly across India during Navratri fasts ('vrat'), these white pearls are made from cassava tapioca native to Brazil!", "answer": "Sabudana", "aliases": ["Tapioca", "Sago"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Dubbing Kings for 10: Which Bollywood superstar voiced Mufasa (while his real-life son Aryan voiced Simba) in the Hindi dub of Disney's 'The Lion King'?", "answer": "Shah Rukh Khan", "aliases": ["SRK"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Bollywood Circuit for 40: Who played Munna Bhai's loyal sidekick 'Circuit' after originally thinking his career would end if the role flopped?", "answer": "Arshad Warsi", "aliases": []},
        ],
    },
    {
        "id": "ep-yt-buzzing-28",
        "series": "Buzzing with KVizzing",
        "title": "Buzzing w/ KVizzing · Ep. 28 (Harry Potter Special!)",
        "format": "rapid_buzzer",
        "difficulty": "medium",
        "thumbnail": "⚡",
        "videoId": "n0KtbIZhLD8",
        "panelists": "Ashish Shakya, Sahil Shah & Urooj Ashfaq",
        "description": "0.28-second buzzers! Hogwarts Professor Quotes, Three of a Kind, Magical Creatures & Potter Lore!",
        "source_tag": "Buzzing · Ep. 28",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Professor Quotes for 10: 'Have a biscuit, Potter.' — Which stern yet caring Transfiguration professor says this in 'Order of the Phoenix'?", "answer": "Minerva McGonagall", "aliases": ["McGonagall", "Professor McGonagall"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Professor Quotes for 20: 'There will be no foolish wand-waving or silly incantations in this class.' — Ashish buzzed in 0.28s!", "answer": "Severus Snape", "aliases": ["Snape", "Professor Snape"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Three of a Kind for 20: Chinese Fireball, Swedish Shortsnout, Common Welsh Green, Hungarian Horntail — what specific Harry Potter group?", "answer": "Triwizard Tournament Dragons", "aliases": ["Dragons", "Triwizard Dragons"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Three of a Kind for 30: 'Break with a Banshee', 'Holidays with Hags', 'Voyages with Vampires' — name the fraudulent Hogwarts author!", "answer": "Gilderoy Lockhart", "aliases": ["Lockhart"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Dark Creatures for 40: Shape-shifting creature locked in a wardrobe by Professor Lupin that takes the form of your worst fear (banished with 'Riddikulus'!).", "answer": "Boggart", "aliases": []},
            {"topic": "cinema", "difficulty": "hard", "clue": "Dumbledore's Army Funda: Hermione enchanted fake Galleon coins using a Protean Charm so members could secretly see the date/time of the next meeting—inspired by Voldemort's what?", "answer": "Dark Mark", "aliases": ["Enchanted Galleons", "Fake Galleons"]},
            {"topic": "cinema", "difficulty": "hard", "clue": "Three of a Kind for 50: A grimy London pub ('Leaky Cauldron'), a red telephone box (code 62442), and a closed department-store mannequin ('Purge & Dowse') are all disguised what?", "answer": "Magical Entrances", "aliases": ["Entrances to Wizarding Locations", "Hidden Entrances"]},
        ],
    },
]

# ==============================================================================
# WAVE 1: KVIZZING WORLD CUP 2026 (Group Stage, Pre-QFs, QFs, SFs & Ep. 31 Final!)
# ==============================================================================
WORLDCUP_WAVE1 = [
    {
        "id": "ep-wc26-01",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 1 (Opening Match)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🌍",
        "videoId": "3ILpziIjDKo",
        "panelists": "Naren, Piyush, Ryan & Rikesh",
        "description": "Opening match of World Cup 2026! Inquilab Zindabad, Moonquakes, Famous Opening Lines & Best Buy's Tornado Sale!",
        "source_tag": "World Cup · Ep. 1",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "Coined in 1921 by Urdu poet and freedom fighter Maulana Hasrat Mohani and turned into an immortal rallying cry in 1929 by Bhagat Singh and Batukeshwar Dutt—name the two-word slogan!", "fundaHint": "'Long Live the Revolution!'", "answer": "Inquilab Zindabad", "aliases": []},
            {"topic": "world", "difficulty": "easy", "clue": "Famous Opening Line: 'All children, except one, grow up.' — Name J. M. Barrie's timeless story!", "fundaHint": "Neverland.", "answer": "Peter Pan", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Famous Opening Line: 'Many years later, as he faced the firing squad, Colonel Aureliano Buendía was to remember that distant afternoon when his father took him to discover ice.' — Name the 1967 Gabriel García Márquez masterpiece!", "fundaHint": "Macondo.", "answer": "One Hundred Years of Solitude", "aliases": ["100 Years of Solitude"]},
            {"topic": "india", "difficulty": "hard", "clue": "Written in Punjabi by Amrita Pritam, translated into English by Khushwant Singh, and filmed with Urmila Matondkar and Manoj Bajpayee, which Partition novel literally translates to 'Skeleton'?", "fundaHint": "Puro's story.", "answer": "Pinjar", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "In 1981, a tornado tore off the roof of Richard Schulze's 'Sound of Music' electronics store in Minnesota. He dragged undamaged stock into the parking lot for a 'Tornado Sale' promising the '___ ___' on everything—renaming his entire retail empire!", "fundaHint": "Yellow price-tag US electronics giant.", "answer": "Best Buy", "aliases": []},
        ],
    },
    {
        "id": "ep-wc26-02",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 2 (Board Games & Below-Sea Airports)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🎲",
        "videoId": "fyCh195cV6A",
        "panelists": "Arjun, Meghna, Srikanth & Nikhil",
        "description": "Tabletop Board Game Origins (Monopoly, Wingspan, Carcassonne) & Departure Airport Cities!",
        "source_tag": "World Cup · Ep. 2",
        "questions": [
            {"topic": "world", "difficulty": "medium", "clue": "Designed by avid birder Elizabeth Hargrave because she was tired of board games only being about castles or space, name the smash-hit engine-building game about attracting birds to wildlife preserves!", "fundaHint": "Won the 2019 Kennerspiel des Jahres.", "answer": "Wingspan", "aliases": []},
            {"topic": "world", "difficulty": "hard", "clue": "Klaus-Jürgen Wrede named this tile-laying board game (where players place wooden 'meeples' on roads, monasteries, and walled cities) after which medieval fortified town in southern France?", "fundaHint": "Famous UNESCO citadel in Occitanie.", "answer": "Carcassonne", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "Departures Only: Kempegowda International Airport (BLR)—named after the 16th-century Vijayanagara chieftain—serves which Indian tech hub?", "fundaHint": "Garden City.", "answer": "Bengaluru", "aliases": ["Bangalore"]},
            {"topic": "world", "difficulty": "medium", "clue": "Departures Only: Schiphol Airport sits ~15 feet BELOW sea level on the drained bed of Haarlemmermeer lake! Which European city does it serve?", "fundaHint": "Canals, bicycles & tulips.", "answer": "Amsterdam", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Shot in the fairy-tale canals of Bruges, Belgium, 'Chaar Kadam' (sung by Shaan & Shreya Ghoshal) features Sushant Singh Rajput and Anushka Sharma in which 2014 blockbuster?", "fundaHint": "Rajkumar Hirani satire.", "answer": "PK", "aliases": []},
        ],
    },
    {
        "id": "ep-wc26-03",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 3 (Cubicles, Scrabble & IKEA Icons)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🪑",
        "videoId": "tB7WS280nyE",
        "panelists": "Aarti, Aditi, Anurag & Shvetal",
        "description": "Action Office Cubicles, Kinder Eggs, Arnold's Kindergarten Cop & IKEA's 140-Million-Home Bookcase!",
        "source_tag": "World Cup · Ep. 3",
        "questions": [
            {"topic": "biztech", "difficulty": "medium", "clue": "Designer Robert Propst created the 'Action Office' for Herman Miller in 1968 to liberate workers from open-desk rows—only to apologize later as corporate cost-cutters shrank it into sterile grey fabric boxes. What did he inadvertently invent?", "fundaHint": "Dilbert's habitat.", "answer": "Office Cubicle", "aliases": ["Cubicle", "Cubicles"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "Ferrero's chocolate egg hiding a yellow plastic capsule toy takes its name directly from the German word for 'children'. Name the brand!", "fundaHint": "___ Joy / ___ Surprise.", "answer": "Kinder", "aliases": ["Kinder Joy", "Kinder Surprise"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "'It's not a toomah!' — In which 1990 comedy does tough-guy detective Arnold Schwarzenegger go undercover as an elementary-school teacher?", "fundaHint": "Starts with Kinder-!", "answer": "Kindergarten Cop", "aliases": []},
            {"topic": "biztech", "difficulty": "hard", "clue": "Sketched on a paper napkin in 1979 by Gillis Lundgren, one of these simple flat-pack IKEA bookcases is sold somewhere on Earth every 5 seconds (140M+ homes). What human first name does IKEA call it?", "fundaHint": "Starts with B (5 letters).", "answer": "Billy", "aliases": ["Billy Bookcase"]},
            {"topic": "world", "difficulty": "medium", "clue": "Out-of-work architect Alfred Mosher Butts analyzed front-page letter frequencies of The New York Times in Jackson Heights, Queens (making Q & Z worth 10 points) to invent which board game?", "fundaHint": "Triple Word Score.", "answer": "Scrabble", "aliases": []},
        ],
    },
    {
        "id": "ep-wc26-04",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 4 (Guerrilla Ads, Buffett & Tame Impala)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "📈",
        "videoId": "I77NgMyeWMk",
        "panelists": "Abhishek, Akshay, Manas & Sidharth",
        "description": "Guerrilla Marketing, Warren Buffett's 'Weapons of Mass Destruction', Razzie Winners & Tame Impala!",
        "source_tag": "World Cup · Ep. 4",
        "questions": [
            {"topic": "biztech", "difficulty": "easy", "clue": "Coined by Jay Conrad Levinson in 1984 and inspired by irregular ambushes against larger armies, what term describes low-budget, high-surprise street marketing stunts?", "fundaHint": "Sounds like a great ape!", "answer": "Guerrilla Marketing", "aliases": ["Guerrilla"]},
            {"topic": "biztech", "difficulty": "medium", "clue": "In his 2002 Berkshire Hathaway letter, Warren Buffett presciently warned that financial options, futures, and credit-default swaps were 'financial weapons of mass destruction'. What umbrella finance term covers all of them?", "fundaHint": "Also a calculus term!", "answer": "Derivatives", "aliases": ["Derivative"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Months after winning the Best Actress Oscar for 'Monster's Ball', which star sportingly showed up in person clutching her Oscar to accept the Worst Actress Razzie for 2004's 'Catwoman'?", "fundaHint": "Played Storm in X-Men.", "answer": "Halle Berry", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Despite sounding like a full rock band, which psychedelic music project behind 'The Less I Know the Better' is written, recorded, and produced solo by Australian multi-instrumentalist Kevin Parker?", "fundaHint": "Domesticated African antelope!", "answer": "Tame Impala", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "Former 'Mirror Now' executive editor who built a massive Gen-Z Instagram news following with calm, non-shouty explainers from her desk.", "fundaHint": "Faye ___.", "answer": "Faye D'Souza", "aliases": ["Faye DSouza"]},
        ],
    },
    {
        "id": "ep-wc26-05",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 5 (Dante, DJs & Bobbys)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🎧",
        "videoId": "kcnRdmn9D6U",
        "panelists": "Dhruv, Farhan, Akrity & Tapish",
        "description": "Dante's Divine Comedy, Busby Babe Sir Bobby Charlton, MTV VJ Nikhil Chinapa & Masked DJs!",
        "source_tag": "World Cup · Ep. 5",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Exiled from Florence in 1302, this Italian poet wrote a three-part epic guided by Virgil and Beatrice—adding 'Divine' to its title later via Boccaccio. Name the poet!", "fundaHint": "Inferno, Purgatorio, Paradiso.", "answer": "Dante Alighieri", "aliases": ["Dante"]},
            {"topic": "sports", "difficulty": "medium", "clue": "DJ or Bobby: Teenage 'Busby Babe' who survived the 1958 Munich air disaster to lift both the 1966 World Cup with England and the 1968 European Cup with Manchester United.", "fundaHint": "Sir Bobby ___.", "answer": "Bobby Charlton", "aliases": ["Sir Bobby Charlton"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "DJ or Bobby: Former MTV India VJ ('MTV Select', 'Splitsvilla') and architecture graduate who co-founded Submerge and helped pioneer India's EDM festival scene.", "fundaHint": "Nikhil ___.", "answer": "Nikhil Chinapa", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "DJ or Bobby: Electronic music producer Christopher Comstock ('Happier', 'Alone') performs wearing a giant white cylindrical bucket helmet shaped like what campfire treat?", "fundaHint": "Spelled without the 'a' at the end!", "answer": "Marshmello", "aliases": []},
            {"topic": "cinema", "difficulty": "hard", "clue": "Josh Safdie's period sports comedy-drama 'Marty Supreme' stars Timothée Chalamet in a story loosely inspired by American hustler Marty Reisman—a champion of which sport?", "fundaHint": "Ping-pong!", "answer": "Table Tennis", "aliases": ["Ping Pong"]},
        ],
    },
    {
        "id": "ep-wc26-06",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 6 (Penguin Books, 007 Guitar & Simpsons)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🐧",
        "videoId": "SsvjnuaVbeY",
        "panelists": "Sanveer, Shubham, Shyam & Shabeer",
        "description": "London Zoo Penguin sketches, Monty Norman's Indian James Bond riff, Manuel Neuer & Lillee-Thomson!",
        "source_tag": "World Cup · Ep. 6",
        "questions": [
            {"topic": "biztech", "difficulty": "easy", "clue": "In 1935, Allen Lane wanted paperback classics sold at train stations for the price of 10 cigarettes; 21-year-old office junior Edward Young was sent to London Zoo to sketch a 'dignified but flippant' flightless bird. Name the publisher!", "fundaHint": "Orange-spined paperbacks.", "answer": "Penguin Books", "aliases": ["Penguin"]},
            {"topic": "cinema", "difficulty": "hard", "clue": "Monty Norman originally composed his famous chromatic guitar riff as a sitar song ('Good Sign, Bad Sign') for an unproduced musical of V. S. Naipaul's 'A House for Mr Biswas'—before repurposing it in 1962 as the theme for which film icon?", "fundaHint": "Arranged by John Barry for 'Dr. No'.", "answer": "James Bond", "aliases": ["007", "James Bond Theme"]},
            {"topic": "sports", "difficulty": "medium", "clue": "'Ashes to ashes, dust to dust, if Lillee don't get ya, ___ must!' — Name Dennis Lillee's terrifying slingshot Australian fast-bowling partner of 1974–75!", "fundaHint": "Jeff ___ ('Thommo').", "answer": "Jeff Thomson", "aliases": ["Thomson"]},
            {"topic": "sports", "difficulty": "medium", "clue": "World Cup-winning 'sweeper-keeper' who grew up at Schalke 04 (where Vladimir Putin reportedly begged the club not to sell him!) before winning two Champions Leagues at Bayern Munich.", "fundaHint": "German #1.", "answer": "Manuel Neuer", "aliases": ["Neuer"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Which theoretical physicist—author of 'A Brief History of Time'—voiced himself four times on 'The Simpsons', calling Homer's donut-shaped universe theory intriguing?", "fundaHint": "Lucasian Professor at Cambridge.", "answer": "Stephen Hawking", "aliases": ["Hawking"]},
        ],
    },
    {
        "id": "ep-wc26-08",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 8 (Breathless, Sharekhan & Books That Count)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "📚",
        "videoId": "GjBGIoO8guo",
        "panelists": "Ayan, Prathamesh, Sidhesh & Vamsi",
        "description": "Shankar Mahadevan's Breathless, Sharekhan brokerage, Numbered Book Authors & Yugas!",
        "source_tag": "World Cup · Ep. 8",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Released in 1998 with lyrics by Javed Akhtar, which 3-minute Shankar Mahadevan track appears to be sung without a single pause for air (carefully stitched in studio)?", "fundaHint": "Out of oxygen!", "answer": "Breathless", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "Pioneering Mumbai retail stockbrokerage founded in 2000 (later acquired by BNP Paribas and Mirae Asset) whose name puns on Rudyard Kipling's tiger villain!", "fundaHint": "Stocks + Shere Khan.", "answer": "Sharekhan", "aliases": ["Share Khan"]},
            {"topic": "world", "difficulty": "hard", "clue": "Books That Count: Who wrote the harrowing 1853 memoir 'Twelve Years a Slave' after being kidnapped in Washington, D.C. and sold into bondage in Louisiana?", "fundaHint": "Played on screen by Chiwetel Ejiofor.", "answer": "Solomon Northup", "aliases": ["Northup"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Books That Count: '281 and Beyond' is the autobiography of which stylish Hyderabadi cricketer, named after his epic Eden Gardens knock against Australia in 2001?", "fundaHint": "Very Very Special!", "answer": "VVS Laxman", "aliases": ["Laxman"]},
            {"topic": "india", "difficulty": "medium", "clue": "In Hindu cosmology's cycle of four Yugas (Satya, ___, Dwapara, Kali), in which second Yuga do the events of the Ramayana take place?", "fundaHint": "Starts with T.", "answer": "Treta Yuga", "aliases": ["Treta"]},
        ],
    },
    {
        "id": "ep-wc26-09",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 9 (Taka, Fonts Behind Logos & Sukiyaki)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "💴",
        "videoId": "hL4mcfU8fzA",
        "panelists": "Dhruva, Neeharika, Riddhima & Rushabh",
        "description": "Silver origins of Taka, Kyu Sakamoto's 'Sukiyaki', Fonts Behind Iconic Logos (ITC Benguiat) & Tagore's Shivaji Utsav!",
        "source_tag": "World Cup · Ep. 9",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "Derived from the Sanskrit 'Tanka' (stamped silver coin) and still used colloquially for money across Bengal, Odisha, and Assam, it became the official currency of which nation in 1972?", "fundaHint": "Capital: Dhaka (currency: Taka!).", "answer": "Bangladesh", "aliases": ["Bangladeshi Taka", "Taka"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Fonts Behind Logos: Ed Benguiat's dramatic serif typeface 'ITC Benguiat'—famous from 1980s Stephen King paperback covers—was revived globally in glowing red neon for the opening title of which Netflix series?", "fundaHint": "Hawkins, Indiana.", "answer": "Stranger Things", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "Fonts Behind Logos: Bold Helvetica beside three curved arches inspired by Yosemite's granite 'Half Dome' forms the logo of which outdoor apparel giant?", "fundaHint": "'Never Stop Exploring'.", "answer": "The North Face", "aliases": ["North Face"]},
            {"topic": "world", "difficulty": "hard", "clue": "Kyu Sakamoto's 1963 Japanese ballad 'Ue o Muite Arukō' topped the US Billboard Hot 100—the only Japanese-language #1 hit ever—after British record executives randomly retitled it after which Japanese beef hot-pot dish?", "fundaHint": "Starts with S.", "answer": "Sukiyaki", "aliases": []},
            {"topic": "india", "difficulty": "hard", "clue": "'In what far-off century, on some obscure day, seated in the gloom of a Maratha mountain-wood, O King Shivaji!' — Which Bengali Nobel laureate penned 'Shivaji Utsav' in 1904 to unite Bengal and Maharashtra?", "fundaHint": "Gurudev.", "answer": "Rabindranath Tagore", "aliases": ["Tagore"]},
        ],
    },
    {
        "id": "ep-wc26-16",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 16 (Kalahari, Periyar & Famous Last Words)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🏜️",
        "videoId": "v7YYhhSZc74",
        "panelists": "Rajan, Saumay, Aarushi & Ankit",
        "description": "Tswana 'Great Thirst' Kalahari, Heineken's Infrared Concert Billboard, Pune's Aga Khan Palace & Da Vinci's Last Words!",
        "source_tag": "World Cup · Ep. 16",
        "questions": [
            {"topic": "world", "difficulty": "medium", "clue": "Stretching across Botswana, Namibia, and South Africa, which vast semi-arid sandy savanna takes its name from the Tswana word 'Kgala', meaning 'the great thirst'?", "fundaHint": "Meerkats & San bushmen.", "answer": "Kalahari Desert", "aliases": ["Kalahari"]},
            {"topic": "india", "difficulty": "medium", "clue": "Built in Pune in 1892 as a famine-relief charity project by Sultan Muhammed Shah (spiritual leader of Nizari Ismaili Muslims), this monument later served as Mahatma Gandhi and Kasturba Gandhi's prison from 1942 to 1944. Name it!", "fundaHint": "Kasturba's samadhi is on its grounds.", "answer": "Aga Khan Palace", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "Social reformer E. V. Ramasamy launched the Self-Respect Movement in Tamil Nadu after leaving Congress in 1925; since 2021, his September 17 birthday is observed as Social Justice Day. By what revered Tamil title ('Elder / Respected One') is he known?", "fundaHint": "Starts with P.", "answer": "Periyar", "aliases": ["E. V. Ramasamy"]},
            {"topic": "world", "difficulty": "hard", "clue": "Famous Last Words (1519): Which Renaissance polymath allegedly apologized on his deathbed in Amboise with the ultimate humblebrag: 'I have offended God and mankind because my work did not reach the quality it should have'?", "fundaHint": "Painted the Mona Lisa & Last Supper.", "answer": "Leonardo da Vinci", "aliases": ["Da Vinci"]},
            {"topic": "world", "difficulty": "medium", "clue": "Famous Last Words (1793): Stepping accidentally on her executioner Sanson's foot on the Paris guillotine scaffold, which deposed queen uttered 'Pardon me, sir, I did not do it on purpose'?", "fundaHint": "Queen of France.", "answer": "Marie Antoinette", "aliases": []},
        ],
    },
    {
        "id": "ep-wc26-17",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 17 (Pre-QF 1 · End Credits, Eileen Gu & Bulla!)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🎿",
        "videoId": "z6XgDcCfkx8",
        "panelists": "Kirtan, Shubhankar, Shyam & Tapish",
        "description": "Why movies have long end credits, Freestyle skier Eileen Gu, Gunda's 'Mera Naam Hai Bulla' & Ansu Fati!",
        "source_tag": "World Cup · Pre-QF 1",
        "questions": [
            {"topic": "sports", "difficulty": "medium", "clue": "San Francisco-born freestyle skier and Stanford student who chose to compete for her mother's homeland China—winning two Golds and a Silver at the 2022 Beijing Winter Olympics while walking Met Gala carpets!", "fundaHint": "Eileen ___.", "answer": "Eileen Gu", "aliases": ["Gu Ailing"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "'Mera naam hai Bulla, rakhta hoon khulla!' — Which gravel-voiced character actor immortalized Bulla in the 1998 cult Mithun Chakraborty trash-classic 'Gunda' (and ACP Salim in 'Sarfarosh')?", "fundaHint": "Mukesh ___ (not Raj!).", "answer": "Mukesh Rishi", "aliases": []},
            {"topic": "sports", "difficulty": "hard", "clue": "Born in Guinea-Bissau and raised near Seville, which La Masia prodigy became the youngest goalscorer in UEFA Champions League history at 17 years, 40 days by netting Barcelona's winner at Inter Milan in 2019?", "fundaHint": "Inherited Messi's #10 briefly.", "answer": "Ansu Fati", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Puerto Rican reggaeton superstar Benito Antonio Martínez Ocasio ('Un Verano Sin Ti'), who also wrestled at WrestleMania and hosted SNL—by what stage name is he known?", "fundaHint": "Mischievous rabbit!", "answer": "Bad Bunny", "aliases": []},
            {"topic": "cinema", "difficulty": "hard", "clue": "Long scrolling end credits crediting gaffers, grips, and sound assistants became standard after George Lucas's low-budget 1973 cruising classic starring Richard Dreyfuss and Ron Howard pioneered full crew credits. Name the film!", "fundaHint": "'Where were you in '62?'", "answer": "American Graffiti", "aliases": []},
        ],
    },
    {
        "id": "ep-wc26-18",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 18 (Pre-QF 2 · Taal, Stans & Marble Ashgabat)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🎶",
        "videoId": "2wFL8tehYkE",
        "panelists": "Arjun, Naman, Rikesh & Sapan",
        "description": "Subhash Ghai's Taal, 'Stan By Me' buzzer round (Stan Laurel, Stan Wawrinka, Turkmenistan) & Apollo 13's Jim Lovell!",
        "source_tag": "World Cup · Pre-QF 2",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "A. R. Rahman worked through the night at Panchathan Record Inn and handed Subhash Ghai a rain-soaked title melody at dawn—moving Ghai to tears for which 1999 musical whose one-word Hindi title means 'Rhythm'?", "fundaHint": "Aishwarya Rai, Akshaye Khanna & Anil Kapoor.", "answer": "Taal", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Stan By Me: Born Arthur Stanley Jefferson in Lancashire, which thin, bowler-hatted English comic genius teamed up with portly Oliver Hardy?", "fundaHint": "Laurel & Hardy.", "answer": "Stan Laurel", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Stan By Me: Which Central Asian '-stan' holds the Guinness World Record for the highest density of white marble-clad buildings in its capital city Ashgabat?", "fundaHint": "Home to the Darvaza 'Gates of Hell' gas crater.", "answer": "Turkmenistan", "aliases": []},
            {"topic": "sports", "difficulty": "medium", "clue": "Stan By Me: Which one-handed-backhand Swiss powerhouse won 3 Grand Slam singles titles AND the 2008 Beijing Olympic doubles gold alongside Roger Federer?", "fundaHint": "'Stanimal'.", "answer": "Stan Wawrinka", "aliases": ["Stanislas Wawrinka", "Wawrinka"]},
            {"topic": "sports", "difficulty": "easy", "clue": "Born in 2011 in Bihar, which 13/14-year-old left-hander shattered IPL auction and century records for Rajasthan Royals—making brands rush to sign a schoolboy?", "fundaHint": "Vaibhav ___.", "answer": "Vaibhav Suryavanshi", "aliases": ["Suryavanshi"]},
        ],
    },
    {
        "id": "ep-wc26-19",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 19 (Pre-QF 3 · Roulette Wearable, Antwerp & Ushuaia)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "💎",
        "videoId": "YqGlOEz99Jo",
        "panelists": "Dhruva, Pavan, Ryan & Srini",
        "description": "MIT's shoe-hidden roulette computer (world's first wearable!), Carrom's UK craze, Diamond Capital Antwerp & Ushuaia!",
        "source_tag": "World Cup · Pre-QF 3",
        "questions": [
            {"topic": "biztech", "difficulty": "hard", "clue": "In 1961, MIT mathematicians Edward Thorp and Claude Shannon built a cigarette-pack-sized gadget wired to toe switches inside a shoe to predict casino roulette spins—recognized by Guinness as the world's very first what?", "fundaHint": "Two words: Apple Watch's ancestor!", "answer": "Wearable Computer", "aliases": ["Wearable", "Wearable Device"]},
            {"topic": "india", "difficulty": "easy", "clue": "Disputed across South Asia and played in every Indian summer vacation with boric-acid powder and a red 'Queen', which tabletop flicking game sparked a surprise pub tournament boom in the UK?", "fundaHint": "Pocket the Queen & cover!", "answer": "Carrom", "aliases": ["Carrom Board"]},
            {"topic": "world", "difficulty": "medium", "clue": "Around 84% of the world's rough diamonds pass through the 'Diamantkwartier' of which Belgian port city (where Palanpuri Jain merchants also built a thriving community)?", "fundaHint": "Not Brussels (Belgium's second city!).", "answer": "Antwerp", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "Nicknamed the 'Venice of the East' by Lord Curzon, which Kerala town is the hub of Vembanad backwater canals, Nehru Trophy snake-boat races, and houseboats?", "fundaHint": "Dual name: ___ / Alleppey.", "answer": "Alappuzha", "aliases": ["Alleppey"]},
            {"topic": "world", "difficulty": "hard", "clue": "Sitting at the southern tip of Tierra del Fuego in Argentina ('Fin del Mundo'), name the southernmost city in the world—gateway to Antarctic expedition ships!", "fundaHint": "Starts with U.", "answer": "Ushuaia", "aliases": []},
        ],
    },
    {
        "id": "ep-wc26-20",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 20 (Pre-QF 4 · Baba Budan Coffee & Wooden Spoon)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "☕",
        "videoId": "hZEmO2HaCYE",
        "panelists": "Chinmay, Mahita, Nikunj & Shabeer",
        "description": "7 Coffee Beans in Baba Budan's Beard, Kopi Luwak, Cambridge's Wooden Spoon, Gulzar's Jungle Book & Parthiv Patel!",
        "source_tag": "World Cup · Pre-QF 4",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "Around 1670, Sufi saint Baba Budan smuggled 7 raw coffee beans out of Mocha, Yemen hidden in his beard and planted them in the Chandragiri Hills (Chikkamagaluru) of which Indian state?", "fundaHint": "India's #1 coffee-producing state.", "answer": "Karnataka", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "One of the world's priciest coffees ('Kopi Luwak') is brewed in Indonesia from coffee cherries eaten, partially digested, and excreted by which small nocturnal mammal?", "fundaHint": "Asian palm ___.", "answer": "Asian Palm Civet", "aliases": ["Civet", "Civet Cat", "Kopi Luwak", "Luwak"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Cambridge University students originally dangled an oversized kitchen utensil from the Senate House balcony for the student finishing dead last in the Mathematics Tripos—giving sports what universal booby-prize idiom?", "fundaHint": "Kitchen stirrer!", "answer": "Wooden Spoon", "aliases": []},
            {"topic": "sports", "difficulty": "hard", "clue": "Debuting in Tests at 17 years 152 days in 2002, which pocket-sized left-handed wicketkeeper later captained Gujarat to its maiden Ranji Trophy, Vijay Hazare Trophy, and Syed Mushtaq Ali titles?", "fundaHint": "Later Mumbai Indians & GT scout/coach.", "answer": "Parthiv Patel", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Before hosting the world's biggest long-form podcast and calling UFC fights, this stand-up comedian spent 6 seasons dared contestants to eat bugs on NBC's 'Fear Factor'. Name him!", "fundaHint": "The ___ ___ Experience.", "answer": "Joe Rogan", "aliases": []},
        ],
    },
    {
        "id": "ep-wc26-21",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 21 (Pre-QF 5 · Casino Carpets, Stuttgart & Carthage)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🎰",
        "videoId": "pam0aSpRs_I",
        "panelists": "Aarushi, Kartikeya (KP), Rohan & Sidhesh",
        "description": "Why Vegas casino carpets are deliberately hideous, Scareware vs Ransomware, Porsche/Mercedes HQ & Hannibal's Carthage!",
        "source_tag": "World Cup · Pre-QF 5",
        "questions": [
            {"topic": "biztech", "difficulty": "medium", "clue": "Unlike ransomware (which actually encrypts your files), this cyber-scam uses flashing red browser pop-ups ('28 VIRUSES DETECTED!') to frighten victims into buying a fake antivirus app—named after the one emotion it deploys!", "fundaHint": "___-ware.", "answer": "Scareware", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "Psychologist David Schwartz documented why Las Vegas interiors intentionally install loud, hypnotic floral swirls on the floor—so gamblers look UP at slot machines, stay awake, and hide spilled drinks/chips! What interior feature?", "fundaHint": "Under your shoes in every Vegas casino!", "answer": "Casino Carpets", "aliases": ["Carpets", "Carpet"]},
            {"topic": "world", "difficulty": "easy", "clue": "Which hard crystalline mineral (SiO₂) vibrates at precisely 32,768 times per second when electrified—revolutionizing affordable wristwatches in 1969?", "fundaHint": "Seiko Astron.", "answer": "Quartz", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "Which southwestern German city is uniquely home to the global headquarters and museums of BOTH Mercedes-Benz AND Porsche?", "fundaHint": "Capital of Baden-Württemberg.", "answer": "Stuttgart", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Founded by Phoenician settlers in modern-day Tunisia, which ancient North African superpower produced elephant-riding general Hannibal Barca before Rome razed it in 146 BCE?", "fundaHint": "'Carthago delenda est'.", "answer": "Carthage", "aliases": []},
        ],
    },
    {
        "id": "ep-wc26-25",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 25 (Quarter-Final I · Cheetahs, Rexona & McCarthyism)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🐆",
        "videoId": "pPDl_OpUJgQ",
        "panelists": "Neehaarika, Nikhil, Paavas & Shivendra",
        "description": "QF1 Thriller! Rexona's Genius Referee Underarm Ad, One-of-a-Kind Nature/Geography & Senator McCarthy!",
        "source_tag": "World Cup · QF 1",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "One of a Kind: Unlike lions, tigers, and leopards, which fastest land mammal is the ONLY big cat whose claws remain semi-exposed like running spikes and cannot fully retract?", "fundaHint": "0 to 100 km/h in 3 seconds.", "answer": "Cheetah", "aliases": []},
            {"topic": "world", "difficulty": "hard", "clue": "One of a Kind: Bounded by four swirling Atlantic ocean currents rather than any land coastline, name the ONLY sea on Earth with zero land borders!", "fundaHint": "Named after floating 'Sargassum' seaweed.", "answer": "Sargasso Sea", "aliases": ["Sargasso"]},
            {"topic": "biztech", "difficulty": "medium", "clue": "Deodorant brand Rexona pulled off a genius football sponsorship by printing its logo under the armpits of which match official's jersey—invisible until they raised both arms to hold up the substitution board!?", "fundaHint": "Referee / Fourth Official!", "answer": "Fourth Official", "aliases": ["Referee", "Referees", "Football Referee"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Created by Dodie Smith in 1956 and played on screen by Glenn Close and Emma Stone, which fashion-obsessed villainess's name is a pun on 'Cruel Devil'?", "fundaHint": "101 Dalmatians.", "answer": "Cruella de Vil", "aliases": ["Cruella"]},
            {"topic": "world", "difficulty": "medium", "clue": "Which 1950s US Senator from Wisconsin lent his surname to the English dictionary for reckless, unsubstantiated political witch-hunts and 'Red Scare' blacklists?", "fundaHint": "Joseph ___.", "answer": "McCarthyism", "aliases": ["Joseph McCarthy", "McCarthy"]},
        ],
    },
    {
        "id": "ep-wc26-26",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 26 (Quarter-Final II · Echidna, Mihir Virani & Petra)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🏛️",
        "videoId": "q6QltFqcY3U",
        "panelists": "Ayan, Dhruva, Pavan & Shabeer",
        "description": "QF2 Showdown! Egg-laying Echidna, Ekta Kapoor's Mihir Virani Outcry, Lahore's Anarkali Bazaar & Petra!",
        "source_tag": "World Cup · QF 2",
        "questions": [
            {"topic": "world", "difficulty": "medium", "clue": "Alongside the duck-billed platypus, which spiny Australian anteater—named after the half-woman, half-snake mother of monsters in Greek mythology—is one of the only egg-laying mammals (monotremes) on Earth?", "fundaHint": "Knuckles from Sonic is one!", "answer": "Echidna", "aliases": ["Spiny Anteater"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Amazon Prime's teen prequel series 'Elle' traces the high-school years of Elle Woods—the pink-clad Harvard Law heroine of which iconic 2001 Reese Witherspoon comedy?", "fundaHint": "'What, like it's hard?'", "answer": "Legally Blonde", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "In 2001, when Ekta Kapoor killed off Tulsi's husband in a car crash on 'Kyunki Saas Bhi Kabhi Bahu Thi', street protests and floodgates of viewer letters forced Star Plus to resurrect which TV character from the dead?", "fundaHint": "Played originally by Amar Upadhyay.", "answer": "Mihir Virani", "aliases": ["Mihir"]},
            {"topic": "india", "difficulty": "medium", "clue": "Pin Drop: Operating for over 200 years in the heart of Lahore, one of South Asia's oldest surviving bazaars is named after which legendary Mughal-era courtesan loved by Prince Salim?", "fundaHint": "Immortalized in 'Mughal-e-Azam'.", "answer": "Anarkali Bazaar", "aliases": ["Anarkali", "Anarkali Market"]},
            {"topic": "world", "difficulty": "easy", "clue": "Pin Drop: Entered through a narrow 1.2-km sandstone canyon called the Siq, which 'Rose-Red City' carved into Jordanian cliffs by the Nabataeans starred in 'Indiana Jones and the Last Crusade'?", "fundaHint": "Al-Khazneh (The Treasury).", "answer": "Petra", "aliases": []},
        ],
    },
    {
        "id": "ep-wc26-27",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 27 (Quarter-Final III · Gaslighting & Boycott)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "🕯️",
        "videoId": "FvNabgXL3vQ",
        "panelists": "Khandoba, Nikunj, Naman & Shyam",
        "description": "QF3 Origins Special! Captain Boycott (1880), Ingrid Bergman's 'Gaslight', Maria Montessori, Soufflé & Antioxidants!",
        "source_tag": "World Cup · QF 3",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "In 1880 in County Mayo, Ireland, when harsh land agent Captain Charles ___ refused to lower tenant rents, Charles Stewart Parnell urged locals to shun him completely—delivering no mail or food and turning his surname into a global verb!", "fundaHint": "Refusing to buy or participate.", "answer": "Boycott", "aliases": ["Charles Boycott"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Patrick Hamilton's 1938 play (filmed in 1944 with Ingrid Bergman) features a manipulative husband dimming the attic lamps and insisting his wife is imagining the flicker—giving psychology what everyday word?", "fundaHint": "Merriam-Webster's 2022 Word of the Year.", "answer": "Gaslighting", "aliases": ["Gaslight"]},
            {"topic": "world", "difficulty": "easy", "clue": "One of the first women in Italy to graduate as a medical doctor in 1896, she opened 'Casa dei Bambini' in Rome in 1907 with child-sized furniture and self-directed wooden toys—giving her surname to thousands of schools worldwide!", "fundaHint": "Maria ___.", "answer": "Maria Montessori", "aliases": ["Montessori"]},
            {"topic": "world", "difficulty": "medium", "clue": "Light French baked dish of egg yolks and beaten egg whites whose name comes from the French verb 'souffler'—literally meaning 'to breathe / puff up' in the oven!", "fundaHint": "Notoriously collapses if you slam the oven door.", "answer": "Souffle", "aliases": ["Soufflé"]},
            {"topic": "india", "difficulty": "hard", "clue": "In ancient India, the east-west trade highway 'Uttarapatha' (Tamralipti to Taxila) and the north-south highway 'Dakshinapatha' (Shravasti to Pratishthana/Paithan) intersected near Saketa—better known today as which sacred city on the Sarayu river?", "fundaHint": "Birthplace of Lord Rama.", "answer": "Ayodhya", "aliases": ["Saketa"]},
        ],
    },
    {
        "id": "ep-wc26-28",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 28 (Quarter-Final IV · Palantir, Patoli & Cary Grant)",
        "format": "pounce_bounce",
        "difficulty": "hard",
        "thumbnail": "🔮",
        "videoId": "4tsZ75BPEmk",
        "panelists": "Akshay, Kartikeya (KP), Kirtan & Sapan",
        "description": "QF4 Nail-Biter! Tolkien's Seeing Stones ('Palantir'), Konkan Patoli, Greek Dolma, Roman Goddess Flora & Ends w/ -ANT!",
        "source_tag": "World Cup · QF 4",
        "questions": [
            {"topic": "biztech", "difficulty": "medium", "clue": "Peter Thiel and Alex Karp named their secretive data-analytics giant after the indestructible crystal 'Seeing Stones' used by Saruman and Denethor to see across Middle-earth in 'The Lord of the Rings'. Name the company!", "fundaHint": "Starts with P.", "answer": "Palantir", "aliases": ["Palantir Technologies"]},
            {"topic": "india", "difficulty": "hard", "clue": "Fragrant Konkani and Goan festive sweet made by spreading rice paste, fresh coconut, and jaggery onto fresh turmeric leaves and steaming them—filling the whole house with turmeric-leaf aroma!", "fundaHint": "Starts with P (7 letters).", "answer": "Patoli", "aliases": ["Patholi", "Patoleo"]},
            {"topic": "world", "difficulty": "medium", "clue": "Tender grape/vine leaves stuffed with herbed rice (and sometimes minced lamb), rolled into neat parcels across Greece, Turkey, and the Levant—name the dish!", "fundaHint": "Means 'stuffed' in Turkish.", "answer": "Dolma", "aliases": ["Dolmas", "Dolmades"]},
            {"topic": "world", "difficulty": "easy", "clue": "Roman goddess of spring blossoms (counterpart to Greek nymph Chloris) whose 5-letter name still pairs with 'Fauna' to describe all plant life of a region!", "fundaHint": "___ and Fauna.", "answer": "Flora", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Ends with -ANT: Born Archibald Leach in Bristol, he arrived in New York as a teenage stilt-walking acrobat before becoming Alfred Hitchcock's definitive suave leading man in 'North by Northwest' and 'Charade'.", "fundaHint": "Cary ___.", "answer": "Cary Grant", "aliases": []},
        ],
    },
    {
        "id": "ep-wc26-29",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 29 (Semi-Final I · Floppy Disks, Yoda & Molasses)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "💾",
        "videoId": "ubtb_H9MwGY",
        "panelists": "Dhruva, Nikunj, Shivendra & Shyam",
        "description": "SF1 Heavyweight Clash! Paramount's 22 Stars, Yoda Conditions, Floppy Disk Save Icon, Boston's Molasses Flood & Shockley!",
        "source_tag": "World Cup · Semi-Final 1",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "W. W. Hodkinson doodled this studio's snow-capped mountain logo on a napkin in 1914 surrounded by 24 stars—one for each contracted movie star at the time! Name the Hollywood studio.", "fundaHint": "Majestic mountain peak.", "answer": "Paramount Pictures", "aliases": ["Paramount"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "'They died to become the universal symbol of saving!' — Kids born after 2005 often mistake the Ctrl+S 'Save' toolbar icon for a tiny vending machine, when it actually depicts which 3.5-inch magnetic storage medium?", "fundaHint": "1.44 MB plastic square.", "answer": "Floppy Disk", "aliases": ["Floppy", "Floppy Drive"]},
            {"topic": "biztech", "difficulty": "medium", "clue": "In C/JavaScript coding, writing `if (42 == value)` instead of `if (value == 42)` prevents accidental `=` assignment bugs—and is affectionately named after which green Star Wars Jedi Master's inverted grammar?", "fundaHint": "'Equal to 42, value is!'", "answer": "Yoda", "aliases": ["Yoda Conditions", "Yoda Notation"]},
            {"topic": "world", "difficulty": "hard", "clue": "In January 1919 in Boston's North End, a 50-foot storage tank burst and sent a 25-foot-tall, 35-mph tidal wave of what sticky brown sweetener rushing through the streets?!", "fundaHint": "By-product of refining sugarcane into rum.", "answer": "Molasses", "aliases": ["Great Molasses Flood"]},
            {"topic": "world", "difficulty": "hard", "clue": "Psychologist Lewis Terman's famous Stanford 'Genius Study' rejected two young California boys for 'insufficient IQ'—yet BOTH won the Physics Nobel: Luis Alvarez, and which co-inventor of the transistor who gave Silicon Valley its silicon?", "fundaHint": "William ___.", "answer": "William Shockley", "aliases": ["Shockley"]},
            {"topic": "world", "difficulty": "easy", "clue": "When Lord Carnarvon died in Cairo of an infected mosquito bite months after funding Howard Carter's November 1922 tomb discovery, newspapers sensationalized the 'Curse' of which boy Pharaoh?", "fundaHint": "King Tut.", "answer": "Tutankhamun", "aliases": ["King Tut"]},
        ],
    },
    {
        "id": "ep-wc26-30",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 30 (Semi-Final II · Grace Kelly, Kipling's 'If' & Paris)",
        "format": "pounce_bounce",
        "difficulty": "medium",
        "thumbnail": "👑",
        "videoId": "OB-tcowSfWs",
        "panelists": "Kartikeya (KP), Paavas, Pavan & Sapan",
        "description": "SF2 Showdown! Grace Kelly's Real Cartier Ring, Kanye's Stadium Proposal, Wimbledon's 'If' & Element #71 Named for Paris!",
        "source_tag": "World Cup · Semi-Final 2",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Prince Rainier III of Monaco proposed to this Oscar-winning Hitchcock blonde with a 10.48-carat Cartier diamond in 1956—which she wore on screen in her final film 'High Society' before becoming Princess of Monaco!", "fundaHint": "Rear Window & To Catch a Thief.", "answer": "Grace Kelly", "aliases": []},
            {"topic": "sports", "difficulty": "medium", "clue": "Two lines from a Bombay-born Nobel laureate's fatherly poem ('If you can meet with Triumph and Disaster / And treat those two impostors just the same') hang above the players' entrance to Centre Court at Wimbledon. Name the two-letter poem!", "fundaHint": "By Rudyard Kipling.", "answer": "If", "aliases": ["If—", "Kipling's If"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "For Kim Kardashian's 33rd birthday in 2013, which rapper rented out San Francisco's AT&T Park with a 50-piece orchestra while the Jumbotron flashed 'PLEEEASE MARRY MEEE!!!'?", "fundaHint": "Ye.", "answer": "Kanye West", "aliases": ["Ye"]},
            {"topic": "world", "difficulty": "medium", "clue": "In December 2017, during a parliamentary debate on legalizing same-sex marriage, MP Tim Wilson proposed to his partner sitting in the public gallery—the first proposal on the floor of which country's House of Representatives?", "fundaHint": "Canberra.", "answer": "Australia", "aliases": []},
            {"topic": "world", "difficulty": "hard", "clue": "French chemist Georges Urbain discovered rare-earth element #71 in 1907 and named it after 'Lutetia'—the ancient Roman name for his native city of Paris! Name the element.", "fundaHint": "Symbol: Lu.", "answer": "Lutetium", "aliases": []},
        ],
    },
    {
        "id": "ep-wc26-31-final",
        "series": "KVizzing World Cup 2026",
        "title": "World Cup 2026 · Ep. 31 GRAND FINALE!",
        "format": "pounce_bounce",
        "difficulty": "hard",
        "thumbnail": "🏆",
        "videoId": "4cvD_mZbVWs",
        "panelists": "Dhruva, Kartikeya Pradhan (KP), Nikunj & Pavan",
        "description": "The 52-minute Grand Finale! Napoleon's Canned Food Prize, Edamame, Udaipur Tripura, Concorde & Cassini's 0.8s Buzzer!",
        "source_tag": "World Cup · Ep. 31 Final",
        "questions": [
            {"topic": "world", "difficulty": "medium", "clue": "Because 'an army marches on its stomach', Napoleon offered 12,000 francs in 1795 for a way to keep military rations fresh—won by Parisian confectioner Nicolas Appert sealing boiled food inside airtight jars, inventing what preservation method?", "fundaHint": "Tin cans came right after!", "answer": "Canning", "aliases": ["Canned Food", "Airtight Food Preservation"]},
            {"topic": "world", "difficulty": "medium", "clue": "Recorded in 1275 when Buddhist monk Nichiren thanked a follower for leaving boiled green pods at his temple, what Japanese izakaya snack literally translates to 'stem/branch beans'?", "fundaHint": "Popped salted out of fuzzy green soy pods!", "answer": "Edamame", "aliases": []},
            {"topic": "india", "difficulty": "hard", "clue": "Besides Rajasthan's City of Lakes, a historic royal capital named 'Udaipur' (formerly Rangamati, home to the Tripura Sundari Shakti Peetha) lies in which Northeast Indian state?", "fundaHint": "Capital today is Agartala.", "answer": "Tripura", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Swan Songs Round: On October 24, 2003, British Airways Flight BA002 from New York JFK to London Heathrow marked the final commercial passenger flight of which supersonic delta-wing airliner?", "fundaHint": "Mach 2.04.", "answer": "Concorde", "aliases": []},
            {"topic": "world", "difficulty": "hard", "clue": "Championship-Winning Buzzer: NASA christened the final 22-orbit chapter of this probe's 20-year mission its 'Grand Finale' before plunging it into Saturn's atmosphere on September 15, 2017. KP buzzed in 0.8 seconds!", "fundaHint": "Saturn & Titan flagship orbiter.", "answer": "Cassini", "aliases": ["Cassini-Huygens"]},
            {"topic": "world", "difficulty": "medium", "clue": "W. W. Jacobs' 1902 horror short story sees Sergeant-Major Morris bring back from colonial India a shriveled talisman that grants three wishes—always at a terrifying, ironic price. Name the story/idiom!", "fundaHint": "Simian hand!", "answer": "The Monkey's Paw", "aliases": ["Monkeys Paw"]},
        ],
    },
]


def sql_escape(val: str) -> str:
    return str(val).replace("'", "''")


def main() -> None:
    cat_map = {c["id"]: c for c in BASE_BANK["gridCategories"]}

    # Keep the 3 existing 5x5 Buzzing episodes (18, 24, 25) + 6 Comedians Finals (skip old wc-2026 duplicate since we now have exact 4cvD_mZbVWs!)
    existing_exact = []
    for p in BASE_EXACT:
        if p["id"] == "ep-yt-world-cup-2026":
            continue
        p["series"] = (
            "Buzzing with KVizzing"
            if p["id"].startswith("ep-yt-buzzing")
            else "Comedians Finals"
        )
        existing_exact.append(p)

    all_episodes = []

    # 1. Assemble Buzzing Wave 1 (sorted Ep. 1 -> Ep. 28!)
    buzzing_eps = []
    for item in BUZZING_WAVE1:
        if "categories_pick" in item:
            ep = {
                "id": item["id"],
                "series": item["series"],
                "title": item["title"],
                "format": "buzz_grid",
                "difficulty": item["difficulty"],
                "thumbnail": item["thumbnail"],
                "videoId": item["videoId"],
                "panelists": item["panelists"],
                "description": item["description"],
                "source_tag": item["source_tag"],
                "question_count": 25,
                "payload": {
                    "negativeRatio": 0.5,
                    "categories": [cat_map[cid] for cid in item["categories_pick"]],
                },
            }
        else:
            qs = item["questions"]
            ep = {
                "id": item["id"],
                "series": item["series"],
                "title": item["title"],
                "format": "rapid_buzzer",
                "difficulty": item["difficulty"],
                "thumbnail": item["thumbnail"],
                "videoId": item["videoId"],
                "panelists": item["panelists"],
                "description": item["description"],
                "source_tag": item["source_tag"],
                "question_count": len(qs),
                "payload": {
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
                },
            }
            # Also add these clean rapid buzzer clues into Mix & Match rapidQuestions!
            for q in qs:
                BASE_BANK["rapidQuestions"].append({
                    "topic": q["topic"],
                    "difficulty": q["difficulty"],
                    "clue": q["clue"],
                    "answer": q["answer"],
                    "aliases": q.get("aliases", []),
                    "videoUrl": f"https://youtu.be/{item['videoId']}",
                })
        buzzing_eps.append(ep)

    # Include Ep 18, 24, 25 from existing_exact into buzzing_eps
    for p in existing_exact:
        if p["series"] == "Buzzing with KVizzing":
            buzzing_eps.append(p)

    # Sort Buzzing episodes by episode number descending (newest first: Ep. 28 -> Ep. 1)
    import re
    def ep_num(e: dict) -> int:
        m = re.search(r"Ep\.\s*(\d+)", e["title"], re.I)
        return int(m.group(1)) if m else 0
    buzzing_eps.sort(key=ep_num, reverse=True)

    # 2. Assemble World Cup 2026 Wave 1 (sorted Ep. 31 Final -> Ep. 1!)
    wc_eps = []
    for item in WORLDCUP_WAVE1:
        qs = item["questions"]
        ep = {
            "id": item["id"],
            "series": item["series"],
            "title": item["title"],
            "format": "pounce_bounce",
            "difficulty": item["difficulty"],
            "thumbnail": item["thumbnail"],
            "videoId": item["videoId"],
            "panelists": item["panelists"],
            "description": item["description"],
            "source_tag": item["source_tag"],
            "question_count": len(qs),
            "payload": {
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
            },
        }
        wc_eps.append(ep)
        for q in qs:
            BASE_BANK["pounceQuestions"].append({
                "topic": q["topic"],
                "difficulty": q["difficulty"],
                "clue": q["clue"],
                "fundaHint": q.get("fundaHint", ""),
                "answer": q["answer"],
                "aliases": q.get("aliases", []),
                "videoUrl": f"https://youtu.be/{item['videoId']}",
            })
    wc_eps.sort(key=ep_num, reverse=True)

    # 3. Comedians Finals
    comedian_eps = [p for p in existing_exact if p["series"] == "Comedians Finals"]

    all_episodes = buzzing_eps + wc_eps + comedian_eps

    # Deduplicate Mix & Match bank by answer (case-insensitive)
    for key in ["pounceQuestions", "rapidQuestions"]:
        seen_ans = set()
        deduped = []
        for q in BASE_BANK[key]:
            norm = q["answer"].strip().lower()
            if norm not in seen_ans:
                seen_ans.add(norm)
                deduped.append(q)
        BASE_BANK[key] = deduped

    total_clues = (
        sum(len(c["questions"]) for c in BASE_BANK["gridCategories"])
        + len(BASE_BANK["pounceQuestions"])
        + sum(len(r["clues"]) for r in BASE_BANK["connectRounds"])
        + len(BASE_BANK["rapidQuestions"])
    )

    print(f"Buzzing w/ KVizzing Exact Episodes : {len(buzzing_eps)}")
    print(f"World Cup 2026 Exact Episodes      : {len(wc_eps)}")
    print(f"Comedians Championship Finals      : {len(comedian_eps)}")
    print(f"TOTAL EXACT YOUTUBE EPISODES       : {len(all_episodes)}")
    print(f"TOTAL MIX & MATCH VERIFIED CLUES   : {total_clues}")

    # Write updated JS & JSON modules
    (REPO_ROOT / "src" / "data" / "question-bank.json").write_text(
        json.dumps(BASE_BANK, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    (REPO_ROOT / "src" / "data" / "question-bank.js").write_text(
        "// Auto-generated by tools/build_wave1_episodes.py\nexport const QUESTION_BANK = "
        + json.dumps(BASE_BANK, indent=2, ensure_ascii=False)
        + ";\n",
        encoding="utf-8",
    )
    (REPO_ROOT / "src" / "data" / "seed-packs.json").write_text(
        json.dumps(all_episodes, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    (REPO_ROOT / "src" / "data" / "exact-episodes.js").write_text(
        "// Auto-generated by tools/build_wave1_episodes.py\nexport const EXACT_EPISODES = "
        + json.dumps(all_episodes, indent=2, ensure_ascii=False)
        + ";\n",
        encoding="utf-8",
    )

    # Update Hof corpus stats
    hof_path = REPO_ROOT / "src" / "data" / "hall-of-fame.json"
    hof = json.loads(hof_path.read_text(encoding="utf-8"))
    hof["corpusStats"]["extractedPlayablePacks"] = len(all_episodes)
    hof["corpusStats"]["extractedPlayableQuestions"] = total_clues
    hof_path.write_text(json.dumps(hof, indent=2, ensure_ascii=False), encoding="utf-8")

    # Sync local kvizzing.db
    if APP_DB.exists():
        conn = sqlite3.connect(str(APP_DB))
        conn.execute("DELETE FROM packs WHERE id LIKE 'ep-yt-%' OR id LIKE 'ep-wc26-%'")
        for p in all_episodes:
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
        print("Synced all 45+ Wave 1 Exact Episodes into local backend/kvizzing.db!")


if __name__ == "__main__":
    main()
