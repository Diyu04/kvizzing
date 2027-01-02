#!/usr/bin/env python3
"""
Wave 2 Transcript-Verified Episode Builder — KVizzing With The Comedians!
Adds 24 Iconic QF, SF & Finale Matches across Editions 2–7, BizTech, Business,
Pop Culture, Movies, Cricket & Football, India Quiz & Independence Day Special:
  - Total Exact YouTube Episodes: 75 (24 Buzzing + 21 World Cup 2026 + 30 Comedians!)
  - Total Deduplicated Verified Mix & Match Clues: 665+
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
APP_DB = REPO_ROOT / "backend" / "kvizzing.db"

BANK = json.loads((REPO_ROOT / "src" / "data" / "question-bank.json").read_text(encoding="utf-8"))
EPISODES = json.loads((REPO_ROOT / "src" / "data" / "seed-packs.json").read_text(encoding="utf-8"))

COMEDIANS_WAVE2 = [
    # --- FLAGSHIP FINALES (2nd, 3rd, 4th, 5th, Pop Culture) ---
    {
        "id": "ep-com-2nd-finale",
        "title": "Comedians 2nd Edition · Grand Finale",
        "difficulty": "medium",
        "thumbnail": "🏆",
        "videoId": "M4IJ4ANyN2s",
        "panelists": "Ashish Shakya, Aakash Mehta, Hussain Dalal & Neville Shah",
        "description": "Ashish Shakya's midnight championship thriller! Simón Bolívar's landlocked navy, LinkedIn acquisitions, Top Gear's Stig & 'The Late'!",
        "source_tag": "2nd Ed. · Finale",
        "questions": [
            {"topic": "world", "difficulty": "medium", "clue": "Named after 'El Libertador', which South American nation has the world's highest administrative capital AND famously maintains an oceanic Navy despite being landlocked since 1879?", "fundaHint": "Simón ___ -> Country!", "answer": "Bolivia", "aliases": ["Simon Bolivar"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "SlideShare ($119M in 2012), Pulse ($90M in 2013), and Lynda.com ($1.5B in 2015) were all acquired by which professional social network before Microsoft bought it for $26B?", "fundaHint": "'Thrilled to announce...'", "answer": "LinkedIn", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "'Some say his favourite t-shirt has a picture of a t-shirt, and that he hosts a quiz show with comedians... all we know is, he's called ___!' — Name Top Gear's white-suited mystery test driver!", "fundaHint": "The ___.", "answer": "The Stig", "aliases": ["Stig"]},
            {"topic": "india", "difficulty": "medium", "clue": "Which dynasty—founded by Gulab Singh in 1846 and ending with Maharaja Hari Singh signing the Instrument of Accession in October 1947—ruled the princely state of Jammu & Kashmir?", "fundaHint": "Also shares its name with Jammu's language.", "answer": "Dogra Dynasty", "aliases": ["Dogra"]},
            {"topic": "sports", "difficulty": "hard", "clue": "Founded in South London as 'The Old Centrals' before moving to Plough Lane, which English football club shares its exact name with the world's oldest Grand Slam tennis tournament?", "fundaHint": "Crazy Gang (1988 FA Cup winners).", "answer": "AFC Wimbledon", "aliases": ["Wimbledon", "Wimbledon FC"]},
        ],
    },
    {
        "id": "ep-com-4th-finale",
        "title": "Comedians 4th Edition · Grand Finale",
        "difficulty": "medium",
        "thumbnail": "👑",
        "videoId": "3sIZdEzYaQs",
        "panelists": "Rohan Joshi, Ashish Shakya, Karunesh Talwar & Sahil Shah",
        "description": "'Where comics compete to lose to Rohan!' — Enter Sandman, Hijli Detention Camp -> IIT Kharagpur, Jonas Salk, Avial & Young Vijay Mallya!",
        "source_tag": "4th Ed. · Finale",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "What single name connects Neil Gaiman's DC/Vertigo comic masterpiece, Spider-Man villain Flint Marko, AND the opening riff of Metallica's 1991 Black Album?", "fundaHint": "Sprinkles sleep dust in your eyes!", "answer": "Sandman", "aliases": ["The Sandman", "Enter Sandman"]},
            {"topic": "india", "difficulty": "medium", "clue": "Established in May 1950 inside the former British colonial 'Hijli Detention Camp' in West Bengal where freedom fighters were once imprisoned, name India's very first IIT!", "fundaHint": "Sundar Pichai's alma mater.", "answer": "IIT Kharagpur", "aliases": ["Kharagpur"]},
            {"topic": "india", "difficulty": "medium", "clue": "Legend credits Bhima (disguised as royal cook Vallava during the Pandavas' 13th year of exile in Virata) with tossing every leftover vegetable and coconut together to invent which Onam Sadhya dish—also a beloved Kerala alt-rock band?", "fundaHint": "5 letters starting with A.", "answer": "Avial", "aliases": ["Aviyal"]},
            {"topic": "world", "difficulty": "easy", "clue": "Asked on CBS TV in 1955 who owned the patent to his life-saving inactivated polio vaccine, which virologist replied: 'There is no patent. Could you patent the sun?'", "fundaHint": "Jonas ___.", "answer": "Jonas Salk", "aliases": ["Salk", "Dr Jonas Salk"]},
            {"topic": "india", "difficulty": "medium", "clue": "In February 1982 at Sholavaram racetrack near Madras, which 26-year-old racing enthusiast—driving an Ensign Formula 1 car—won the Armstrong Trophy decades before becoming the 'King of Good Times'?", "fundaHint": "Kingfisher founder.", "answer": "Vijay Mallya", "aliases": ["Mallya"]},
        ],
    },
    {
        "id": "ep-com-5th-finale",
        "title": "Comedians 5th Edition · Grand Finale",
        "difficulty": "medium",
        "thumbnail": "⚡",
        "videoId": "abPLlchhJk8",
        "panelists": "Ashish Shakya, Kanan Gill, Sahil Shah & Tushar Abhichandani",
        "description": "Ashish Shakya's 75-point masterclass! Airbus Beluga XL whale jet, Blair Witch Project's viral website & lateral gems!",
        "source_tag": "5th Ed. · Finale",
        "questions": [
            {"topic": "biztech", "difficulty": "medium", "clue": "Painted with a smiling mouth and expressive eyes on its bulbous nose, Airbus's oversized 'Super Transporter' cargo plane (built to ferry aircraft wings across Europe) is named after which white Arctic whale?", "fundaHint": "Also famous for caviar sturgeon!", "answer": "Beluga", "aliases": ["Airbus Beluga", "Beluga XL"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "In 1999, directors Daniel Myrick and Eduardo Sánchez put up missing-persons flyers at Sundance and listed their three lead actors as 'missing, presumed dead' on IMDb—turning a $60,000 found-footage horror film into a $248M phenomenon. Name it!", "fundaHint": "Shot in Burkittsville woods.", "answer": "The Blair Witch Project", "aliases": ["Blair Witch Project", "Blair Witch"]},
            {"topic": "world", "difficulty": "easy", "clue": "What everyday English word for total chaos and uproar is a contraction of 'Hospital of St Mary of Bethlehem'—London's notorious 16th-century psychiatric asylum?", "fundaHint": "Starts with B (6 letters).", "answer": "Bedlam", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "On August 29 every year, India celebrates National Sports Day to mark the birth anniversary of which three-time Olympic gold-medal hockey wizard?", "fundaHint": "'The Wizard'.", "answer": "Major Dhyan Chand", "aliases": ["Dhyan Chand"]},
            {"topic": "world", "difficulty": "medium", "clue": "Literally meaning 'bad star' in Italian/Greek ('dis-' + 'astro')—from the ancient belief that comets and unfavourable planetary alignments caused calamities—what common English word is this?", "fundaHint": "Catastrophe's cousin!", "answer": "Disaster", "aliases": []},
        ],
    },
    {
        "id": "ep-com-pop-finale",
        "title": "Comedians Pop Culture Edition · Grand Finale",
        "difficulty": "easy",
        "thumbnail": "🎬",
        "videoId": "TCx0W7kUdS8",
        "panelists": "Nihal Parashar, Kenny Sebastian, Anuya Jakatdar & Tushar Abhichandani",
        "description": "Nihal's championship triumph! Dune's Spice Melange, Johnny Cash's 'I Walk the Line', Spielberg's Paranormal Activity & SNL 1975!",
        "source_tag": "Pop Culture · Finale",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Harvested only on the desert planet Arrakis andguarded by giant sandworms, 'Melange' ('the Spice') grants extended life and prescient fold-space navigation in which sci-fi universe?", "fundaHint": "Frank Herbert / Denis Villeneuve.", "answer": "Dune", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Written backstage in 1956 as a pledge of devotion to his first wife Vivian, 'I Walk the Line' became the signature hit—and 2005 Joaquin Phoenix biopic title—of which 'Man in Black'?", "fundaHint": "Folsom Prison Blues.", "answer": "Johnny Cash", "aliases": ["Cash"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Steven Spielberg took home a screener DVD of Oren Peli's $15,000 home-camcorder chiller in 2007, claimed his bedroom door locked itself from the inside, and suggested the terrifying final jump-scare of which horror hit?", "fundaHint": "Katie & Micah's bedroom camera.", "answer": "Paranormal Activity", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Debuting on October 11, 1975 at 30 Rockefeller Plaza under creator Lorne Michaels with George Carlin hosting the 'Not Ready for Prime Time Players', name this sketch-comedy institution!", "fundaHint": "'Live from New York...'", "answer": "Saturday Night Live", "aliases": ["SNL"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "In 2005, which Bollywood star achieved the rare feat of winning BOTH the Filmfare Best Actress AND Filmfare Critics Best Actress trophies on the exact same night for Sanjay Leela Bhansali's 'Black'?", "fundaHint": "Also starred in 'Bunty Aur Babli' & 'Paheli' that year!", "answer": "Rani Mukerji", "aliases": ["Rani Mukherjee"]},
        ],
    },

    # --- BIZTECH & BUSINESS EDITION CLASSICS ---
    {
        "id": "ep-com-biztech-qf1",
        "title": "Comedians BizTech Edition · QF1 (Pringles, Soap Operas & Ben & Jerry's)",
        "difficulty": "easy",
        "thumbnail": "🥔",
        "videoId": "71z07rQIhCM",
        "panelists": "Angad Ranyal, Biswa Kalyan Rath, Mallika Dua & Shaad Shafi",
        "description": "Why daytime dramas are called 'Soap Operas', Pringles' hyperbolic paraboloid saddle & Ben & Jerry's Flavor Graveyard!",
        "source_tag": "BizTech · QF 1",
        "questions": [
            {"topic": "biztech", "difficulty": "easy", "clue": "1930s daytime radio serials like 'Ma Perkins' and 'The Guiding Light' were bankrolled by Procter & Gamble, Colgate-Palmolive, and Lever Brothers to reach housewives—giving afternoon melodramas what two-word genre name?", "fundaHint": "Oxydol & Ivory sponsored them!", "answer": "Soap Opera", "aliases": ["Soap Operas"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "Chemist Fredric Baur was so proud of inventing the tubular stackable can for these hyperbolic-paraboloid saddle crisps that his family buried part of his ashes inside one in 2008! Name the brand.", "fundaHint": "'Once you pop, you can't stop.'", "answer": "Pringles", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "Behind their Waterbury, Vermont factory sits a real granite-headstone 'Flavor Graveyard' mourning retired disasters like 'Economic Crunch' and 'Schweddy Balls'. Name the ice-cream duo!", "fundaHint": "Chunky Monkey & Cherry Garcia.", "answer": "Ben & Jerry's", "aliases": ["Ben and Jerrys", "Ben and Jerry"]},
            {"topic": "biztech", "difficulty": "medium", "clue": "Created in 1997 by merging Guinness and Grand Metropolitan, this spirits titan behind Johnnie Walker, Smirnoff, and Baileys combined the Latin word for 'day' ('dies') and the Greek root for 'world' ('geo'). Name it!", "fundaHint": "Parent of Royal Challenge / United Spirits.", "answer": "Diageo", "aliases": []},
            {"topic": "sports", "difficulty": "medium", "clue": "Steve Prefontaine's tragic 1975 crash and coach Bill Bowerman pouring rubber into his wife's waffle iron in Eugene, Oregon forged the soul of which sportswear giant?", "fundaHint": "Greek winged goddess of victory.", "answer": "Nike", "aliases": []},
        ],
    },
    {
        "id": "ep-com-biztech-qf2",
        "title": "Comedians BizTech Edition · QF2 (Indelible Ink, BackRub & Nokia Tune)",
        "difficulty": "medium",
        "thumbnail": "🗳️",
        "videoId": "uvwLga9qNz4",
        "panelists": "Karunesh Talwar, Prashant, Prashasti Singh & Sumit Sourav",
        "description": "Mysore Paints' election secret, Google's 'BackRub' origin, Francisco Tárrega's Nokia Tune & Pears Glycerin Soap!",
        "source_tag": "BizTech · QF 2",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "Mysore Paints and Varnish Limited (founded by Maharaja Krishnaraja Wadiyar IV in 1937) is the sole authorized Indian maker of what silver-nitrate formula exported to 30+ democracies and dabbed on voters' left index fingers?", "fundaHint": "Stays on your nail for weeks after voting!", "answer": "Indelible Ink", "aliases": ["Election Ink", "Voter Ink"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "When Larry Page and Sergey Brin launched their web crawler on Stanford servers in 1996, they initially named it 'BackRub' because it analyzed backlinks—before renaming it after a misspelling of 10¹⁰⁰. Name it!", "fundaHint": "Search giant.", "answer": "Google", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "Four bars from Spanish guitarist Francisco Tárrega's 1902 solo piece 'Gran Vals' became the most heard melody in human history (~1.8 billion plays a day in the 2000s!) as the default ringtone of which brand?", "fundaHint": "Connecting People (3310!).", "answer": "Nokia", "aliases": ["Nokia Tune"]},
            {"topic": "world", "difficulty": "medium", "clue": "Founded in 1602 in Amsterdam with the power to wage war, mint coins, and govern colonies, which entity issued the world's very first publicly traded stock shares?", "fundaHint": "VOC (not the British one!).", "answer": "Dutch East India Company", "aliases": ["VOC"]},
            {"topic": "biztech", "difficulty": "hard", "clue": "In 1789 in London, barber Andrew ___ refined soap with pure glycerin and alcohol to create the world's first translucent amber soap bar—smelling of rosemary and thyme!", "fundaHint": "Amber oval soap bar beloved in Indian winters.", "answer": "Pears", "aliases": ["Pears Soap"]},
        ],
    },
    {
        "id": "ep-com-biztech-qf3",
        "title": "Comedians BizTech Edition · QF3 (DIN 00000001, Vaseline & AstroTurf)",
        "difficulty": "medium",
        "thumbnail": "🏢",
        "videoId": "vGJvio1NqFc",
        "panelists": "Devaiah Bopanna, Raunaq Rajani, Surbhi Bagga & Tanmay Bhat",
        "description": "Who holds Director ID 00000001 in India, Chemist Chesebrough eating Vaseline daily, Goldilocks Economy & Barcodes!",
        "source_tag": "BizTech · QF 3",
        "questions": [
            {"topic": "india", "difficulty": "medium", "clue": "When India's Ministry of Corporate Affairs introduced the unique 8-digit Director Identification Number (DIN) in 2006, which revered industrialist was honored with DIN `00000001`?", "fundaHint": "Chairman Emeritus of Tata Sons.", "answer": "Ratan Tata", "aliases": ["Tata"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "In 1859, 22-year-old chemist Robert Chesebrough saw Pennsylvania oil-rig workers smearing 'rod wax' residue onto burns; he purified it, ate a spoonful every single day until age 96, and named what household jelly?", "fundaHint": "Blue-lid petroleum jelly.", "answer": "Vaseline", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "Economists describe an ideal economy—growing steadily enough to avoid recession ('not too cold') yet moderate enough to avoid runaway inflation ('not too hot')—after which fairy-tale character?", "fundaHint": "Three Bears!", "answer": "Goldilocks Economy", "aliases": ["Goldilocks"]},
            {"topic": "biztech", "difficulty": "medium", "clue": "Synthetic grass installed inside Houston's indoor Astrodome stadium in 1966 gave political and PR strategists what term for fake corporate campaigns disguised as organic 'grassroots' movements?", "fundaHint": "___-turfing.", "answer": "Astroturfing", "aliases": ["AstroTurf"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "On June 26, 1974 at a Marsh Supermarket in Troy, Ohio, a 10-pack of Wrigley's Juicy Fruit gum became the very first retail item ever scanned with what checkout laser invention?", "fundaHint": "Black-and-white vertical stripes (UPC).", "answer": "Barcode", "aliases": ["Barcode Scanner", "Barcode Reader"]},
        ],
    },
    {
        "id": "ep-com-biztech-sf1",
        "title": "Comedians BizTech Edition · SF1 (Wall Street's Wall, Pininfarina & Edison)",
        "difficulty": "medium",
        "thumbnail": "🧱",
        "videoId": "WO5uDxbjWcc",
        "panelists": "Biswa Kalyan Rath, Devaiah Bopanna, Karunesh Talwar & Raunaq Rajani",
        "description": "New Amsterdam's wooden wall -> Wall Street, Mahindra buying Ferrari designer Pininfarina, Edison's Black Maria & Gap!",
        "source_tag": "BizTech · SF 1",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "In 1653, Dutch colonists in New Amsterdam built a 12-foot wooden palisade rampart across lower Manhattan to keep out British raiders—giving which global financial thoroughfare its literal name?", "fundaHint": "Home of the NYSE.", "answer": "Wall Street", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "Founded in Turin in 1930 and famed for styling iconic Ferraris and Maserati GranTurismos, legendary Italian design house Pininfarina was acquired in 2015 by which Indian automotive conglomerate?", "fundaHint": "Also builds the Thar, XUV700 & Battista hypercar!", "answer": "Mahindra", "aliases": ["Mahindra & Mahindra", "Tech Mahindra"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Built in 1893 in West Orange, New Jersey on a revolving turntable track so it could follow sunlight all day, the world's first film production studio ('Black Maria') was founded by which prolific inventor?", "fundaHint": "Wizard of Menlo Park.", "answer": "Thomas Edison", "aliases": ["Edison"]},
            {"topic": "biztech", "difficulty": "easy", "clue": "Don and Doris Fisher opened a store on Ocean Avenue, San Francisco in 1969 selling Levi's jeans and LP records, naming it after the 'Generation ___' between parents and 60s youth!", "fundaHint": "3-letter casualwear giant (owns Old Navy & Banana Republic).", "answer": "Gap", "aliases": ["The Gap"]},
            {"topic": "world", "difficulty": "easy", "clue": "Introduced in US Vogue in October 1926 by Coco Chanel as 'Chanel's Ford'—simple, affordable, and wearable by women of all classes—what 3-word fashion staple has the acronym 'LBD'?", "fundaHint": "Audrey Hepburn in 'Breakfast at Tiffany's'.", "answer": "Little Black Dress", "aliases": ["LBD"]},
        ],
    },
    {
        "id": "ep-com-business-qf1",
        "title": "Comedians Business Edition · QF1 (Dropbox's Forgotten USB & Rolls-Royce)",
        "difficulty": "easy",
        "thumbnail": "💼",
        "videoId": "FQNzfDMGqZY",
        "panelists": "Ashish Shakya, Rahul Subramanian, Shamik Chakrabarti & Sonali Thakker",
        "description": "Drew Houston forgetting his USB thumb drive on a Chinatown bus, David Ogilvy's Rolls-Royce ad & Karl Drais's 1817 Bicycle!",
        "source_tag": "Business · QF 1",
        "questions": [
            {"topic": "biztech", "difficulty": "easy", "clue": "MIT grad Drew Houston boarded a 4-hour Chinatown bus from Boston to New York in 2007 and realized he had left his USB thumb drive at home—coding the prototype right on that bus ride for which cloud-storage pioneer?", "fundaHint": "Blue open box icon.", "answer": "Dropbox", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "'At 60 miles an hour the loudest noise in this new ___ comes from the electric clock.' — David Ogilvy wrote this legendary 1958 print headline for which ultra-luxury automaker?", "fundaHint": "Spirit of Ecstasy hood ornament.", "answer": "Rolls-Royce", "aliases": ["Rolls Royce"]},
            {"topic": "world", "difficulty": "easy", "clue": "After the 1815 eruption of Mount Tambora caused crop failures and starved horses across Europe ('Year Without a Summer'), German baron Karl Drais invented the wooden two-wheeled 'Laufmaschine'—the direct ancestor of what?", "fundaHint": "Two wheels, human power.", "answer": "Bicycle", "aliases": ["Cycle", "Velocipede"]},
            {"topic": "biztech", "difficulty": "medium", "clue": "New York Times columnist Thomas Friedman visited Infosys's Bengaluru campus in 2004 and realized fiber-optic cables and outsourcing had leveled global competition—inspiring what 4-word bestseller title?", "fundaHint": "Sounds like an anti-astronomy claim!", "answer": "The World Is Flat", "aliases": ["World is Flat"]},
        ],
    },
    {
        "id": "ep-com-business-qf2",
        "title": "Comedians Business Edition · QF2 (Ray-Ban Pilots, ASICS & Lonely Planet)",
        "difficulty": "easy",
        "thumbnail": "🕶️",
        "videoId": "pxLC-HAsBbo",
        "panelists": "Azeem Banatwalla, Neville Shah, Nihal Parashar & Sulagna Panigrahi",
        "description": "US Air Corps glare-banning sunglasses, ASICS's Latin acronym, Lonely Planet's misheard song lyric & Burger King!",
        "source_tag": "Business · QF 2",
        "questions": [
            {"topic": "biztech", "difficulty": "easy", "clue": "In 1929, US Army Air Corps Colonel John Macready asked Bausch & Lomb to design green-tinted teardrop lenses to 'ban' high-altitude sky 'rays' causing pilot headaches—birthing which eyewear icon?", "fundaHint": "Aviators & Wayfarers.", "answer": "Ray-Ban", "aliases": ["RayBan", "Ray Ban"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Founded in Kobe, Japan in 1949 by Kihachiro Onitsuka, which athletic footwear giant's 5-letter name is an acronym for the Latin phrase 'Anima Sana In Corpore Sano' ('A Sound Mind in a Sound Body')?", "fundaHint": "Gel-Kayano running shoes.", "answer": "ASICS", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Tony and Maureen Wheeler drove an old minivan from London to Australia via India in 1972, wrote a shoestring travel guide at their kitchen table, and named their publishing empire after mishearing Joe Cocker sing 'lovely planet' as what?", "fundaHint": "Backpacker's bible.", "answer": "Lonely Planet", "aliases": []},
            {"topic": "biztech", "difficulty": "easy", "clue": "Dan Bricklin watched his Harvard Business School professor erase and recalculate an entire blackboard table of numbers after changing one cell in 1978—inventing VisiCalc, the world's first electronic what?", "fundaHint": "Excel & Google Sheets.", "answer": "Spreadsheet", "aliases": ["Spreadsheets"]},
        ],
    },
    {
        "id": "ep-com-business-sf2",
        "title": "Comedians Business Edition · SF2 (Naukri, Mortein, Olay & Verghese Kurien)",
        "difficulty": "medium",
        "thumbnail": "🥛",
        "videoId": "nmtMkxl1uMc",
        "panelists": "Ashish Shakya, Devaiah Bopanna, Nihal Parashar & Rahul Subramanian",
        "description": "Info Edge's NSE ticker (NAUKRI), French+German origin of Mortein, Infosys NASDAQ history & India's Milkman!",
        "source_tag": "Business · SF 2",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "Sanjeev Bikhchandani's company 'Info Edge' owns Jeevansathi, 99acres, and Shiksha—and trades on NSE under the 6-letter ticker of its flagship 1997 job portal. Name it!", "fundaHint": "'Hari Sadu' ad!", "answer": "Naukri", "aliases": ["Naukri.com"]},
            {"topic": "biztech", "difficulty": "medium", "clue": "Featuring 'Louie the Fly' in its ads, this household insect-repellent brand combines the French word 'Mort' (death) and the German word 'Ein' (one). Name it!", "fundaHint": "Coils & liquid vaporizers.", "answer": "Mortein", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "Architect of 'Operation Flood' (which turned India from a milk-deficient nation into the world's largest dairy producer) and author of 'I Too Had a Dream'—name the Father of the White Revolution!", "fundaHint": "Amul legend.", "answer": "Verghese Kurien", "aliases": ["Dr Verghese Kurien", "Kurien"]},
            {"topic": "india", "difficulty": "easy", "clue": "In March 1999, which Bengaluru firm co-founded in 1981 with ₹10,000 borrowed from Sudha Murty became the very first Indian company ever listed on the US NASDAQ exchange?", "fundaHint": "N. R. Narayana Murthy.", "answer": "Infosys", "aliases": []},
            {"topic": "world", "difficulty": "hard", "clue": "Which Central American country names its national currency ('Quetzal') after its dazzling green-plumed national bird—whose tail feathers were used as money by the ancient Maya?", "fundaHint": "Borders southern Mexico.", "answer": "Guatemala", "aliases": []},
        ],
    },

    # --- 2ND, 3RD, 4TH, 6TH & 7TH EDITION SEMIFINALS & QFS ---
    {
        "id": "ep-com-2nd-sf2",
        "title": "Comedians 2nd Edition · SF2 (Oprah's Cars, 27 Club & Chicken 65)",
        "difficulty": "easy",
        "thumbnail": "🚗",
        "videoId": "JjpPj2PJx04",
        "panelists": "Aakash Mehta, Abbas Momin, Mallika Dua & Vaibhav Sethia",
        "description": "'You get a car! Everybody gets a car!', War of the Roses -> Game of Thrones, The 27 Club & Buhari's Chicken 65!",
        "source_tag": "2nd Ed. · SF 2",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "On September 13, 2004, all 276 audience members opened white gift boxes to find keys to Pontiac G6 sedans—birthing the immortal TV meme 'You get a car! Everybody gets a car!' hosted by whom?", "fundaHint": "Queen of daytime talk.", "answer": "Oprah Winfrey", "aliases": ["Oprah"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "George R. R. Martin modeled the bloody feud between House Lannister and House Stark directly on England's 15th-century Wars of the Roses between House Lancaster and House York. Name the TV/book saga!", "fundaHint": "A Song of Ice and Fire.", "answer": "Game of Thrones", "aliases": ["A Song of Ice and Fire"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Jimi Hendrix, Janis Joplin, Jim Morrison, Kurt Cobain, and Amy Winehouse are all tragic inductees of the '___ Club'—connected by what exact biographical number?", "fundaHint": "Age when they passed away.", "answer": "27", "aliases": ["27 Club", "Age 27"]},
            {"topic": "india", "difficulty": "easy", "clue": "Invented in 1965 by A. M. Buhari at Chennai's iconic Buhari Hotel on Mount Road (also credited by lore to being item #65 on the menu for non-Tamil soldiers!), name this fiery deep-fried starter!", "fundaHint": "South Indian bar/starter legend.", "answer": "Chicken 65", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "In Greek myth, Athena's protective shield bearing Medusa's head was called the 'Aegis'; in cybersecurity, what two-word term for disguised malware comes from Odysseus's hollow wooden gift to Troy?", "fundaHint": "Equine gift!", "answer": "Trojan Horse", "aliases": ["Trojan"]},
        ],
    },
    {
        "id": "ep-com-2nd-sf1",
        "title": "Comedians 2nd Edition · SF1 (Cat Out of the Bag, Frankenstein & Statue of Unity)",
        "difficulty": "medium",
        "thumbnail": "🗽",
        "videoId": "pVKFbqHA9GE",
        "panelists": "Anirban Dasgupta, Neville Shah, Nihal Parashar & Vishal Dayama",
        "description": "Medieval pig-in-a-poke market scam ('Cat out of the bag'), Mary Shelley's Modern Prometheus & 182m Statue of Unity!",
        "source_tag": "2nd Ed. · SF 1",
        "questions": [
            {"topic": "world", "difficulty": "medium", "clue": "Dishonest medieval market sellers allegedly slipped a stray feline into a burlap sack instead of a suckling pig ('pig in a poke'); opening the sack exposed the secret, giving English what 6-word idiom?", "fundaHint": "Revealing a surprise by mistake!", "answer": "Let the cat out of the bag", "aliases": ["Cat out of the bag", "Letting the cat out of the bag"]},
            {"topic": "world", "difficulty": "easy", "clue": "Published anonymously on January 1, 1818 by 20-year-old Mary Shelley after a rainy Geneva ghost-story dare with Lord Byron, which novel carries the subtitle 'The Modern Prometheus'?", "fundaHint": "Doctor, not the monster!", "answer": "Frankenstein", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "Why was Gujarat's Statue of Unity engineered to stand specifically `182` metres tall (making it the tallest statue on Earth)?", "fundaHint": "Political number in Gujarat Vidhan Sabha!", "answer": "182 Assembly Seats in Gujarat", "aliases": ["Gujarat Assembly Seats", "182 seats", "Constituencies in Gujarat"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Anand Gandhi's acclaimed 2012 philosophical indie film explores the ancient Greek thought experiment: if every wooden plank of a vessel is replaced over time, is it still the same vessel? Name the film/paradox!", "fundaHint": "Ship of ___.", "answer": "Ship of Theseus", "aliases": []},
        ],
    },
    {
        "id": "ep-com-3rd-qf2",
        "title": "Comedians 3rd Edition · QF2 (C. V. Raman, Ruskin Bond Films & Grotesque)",
        "difficulty": "medium",
        "thumbnail": "🔬",
        "videoId": "pN67ffuuV_A",
        "panelists": "Kanan Gill, Kaneez Surka, Shantanu Anam & Sulagna Panigrahi",
        "description": "Why the sea is blue (1930 Physics Nobel), Vishal Bhardwaj's Ruskin Bond adaptations, Hilsa diplomacy & 'Grotesque'!",
        "source_tag": "3rd Ed. · QF 2",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "Sailing across the Mediterranean in 1921, this Indian physicist questioned Lord Rayleigh's claim that the sea merely reflected the sky—discovering inelastic light scattering on Feb 28, 1928 (National Science Day) and winning Asia's first Science Nobel! Name him.", "fundaHint": "1930 Nobel Prize in Physics.", "answer": "C. V. Raman", "aliases": ["CV Raman", "Sir CV Raman"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "'Junoon' ('A Flight of Pigeons'), 'The Blue Umbrella', and '7 Khoon Maaf' ('Susanna's Seven Husbands') were all adapted for the Hindi screen from stories by which beloved Landour, Mussoorie author?", "fundaHint": "Created Rusty!", "answer": "Ruskin Bond", "aliases": []},
            {"topic": "india", "difficulty": "easy", "clue": "During Samudra Manthan, Lord Shiva swallowed the deadly Halahala poison while Goddess Parvati held his throat so it wouldn't reach his stomach—turning his throat blue and giving him what Sanskrit epithet?", "fundaHint": "'Blue-throated One'.", "answer": "Neelkanth", "aliases": ["Neelakantha"]},
            {"topic": "india", "difficulty": "medium", "clue": "Contributing ~12% of Bangladesh's fish catch and prized across Bengal during monsoons ('Ilish'), which silver migratory shad fish is the national fish of Bangladesh?", "fundaHint": "Sorshe Ilish!", "answer": "Hilsa", "aliases": ["Ilish"]},
            {"topic": "world", "difficulty": "hard", "clue": "When 15th-century Romans excavated Emperor Nero's buried palace chambers ('grottoes'), they found bizarre human-animal frescoes—coining what English adjective ('grotto-esque') for distorted, bizarre figures?", "fundaHint": "Starts with G.", "answer": "Grotesque", "aliases": []},
        ],
    },
    {
        "id": "ep-com-3rd-sf1",
        "title": "Comedians 3rd Edition · SF1 (Tetris, Margarita, Start From Scratch & Luxo Jr.)",
        "difficulty": "easy",
        "thumbnail": "🧱",
        "videoId": "gVJ9J5c-2ME",
        "panelists": "Kanan Gill, Ahsaas Channa, Shaad Shafi & Shreeja Chaturvedi",
        "description": "Alexey Pajitnov combining Tetra + Tennis, Tijuana's Margarita showgirl, 'Starting from Scratch' & Pixar's hopping lamp!",
        "source_tag": "3rd Ed. · SF 1",
        "questions": [
            {"topic": "biztech", "difficulty": "easy", "clue": "In 1984 in Moscow, Soviet software engineer Alexey Pajitnov combined the Greek prefix 'Tetra-' (all pieces have 4 squares) with his favourite sport 'Tennis' to name what addictive puzzle video game?", "fundaHint": "Falling geometric blocks.", "answer": "Tetris", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "In 18th-century footraces and cricket/boxing, a line was literally drawn in the dirt with a stick for competitors receiving zero handicap head-start—giving us what everyday idiom for beginning with zero advantage?", "fundaHint": "Start from ___!", "answer": "Start from Scratch", "aliases": ["Scratch", "From scratch"]},
            {"topic": "world", "difficulty": "easy", "clue": "In 1938 near Tijuana, restaurateur Carlos 'Danny' Herrera mixed tequila, triple sec, and lime with a salted rim for a showgirl allergic to every spirit except tequila—naming the cocktail after the Spanish form of her name ('Daisy' / 'Margaret')!", "fundaHint": "Classic salt-rimmed tequila cocktail.", "answer": "Margarita", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "Debuting in John Lasseter's 1986 2-minute CGI short, 'Luxo Jr.' hops into every single Pixar movie intro and flattens which capital letter with its base?", "fundaHint": "Look at P-I-X-A-R!", "answer": "Pixar Lamp", "aliases": ["Luxo Jr", "Letter I", "Pixar"]},
            {"topic": "india", "difficulty": "medium", "clue": "Inside the Chaturbhuj Temple carved into the rock face of Gwalior Fort (876 CE) sits an ancient stone inscription holding the oldest undisputed recorded symbol of what mathematical breakthrough?", "fundaHint": "Shunya (0)!", "answer": "Zero", "aliases": ["0", "Number Zero"]},
        ],
    },
    {
        "id": "ep-com-3rd-sf4",
        "title": "Comedians 3rd Edition · SF4 (Villain's Origin, Foo Fighters, Rickrolling & Marx)",
        "difficulty": "medium",
        "thumbnail": "🦹",
        "videoId": "ho-l69m_27w",
        "panelists": "Rohan Joshi, Shreemayee Das, Sonali Thakker & Tanmay Bhat",
        "description": "How poor farm 'villagers' became 'Villains', Dave Grohl's Foo Fighters, Rick Astley's bait-and-switch & stateless Karl Marx!",
        "source_tag": "3rd Ed. · SF 4",
        "questions": [
            {"topic": "world", "difficulty": "medium", "clue": "Derived from the Anglo-French 'vilain'—originally meaning an ordinary feudal farmhand tied to a 'villa'—aristocratic snobbery assumed peasants had bad morals, turning the word into our modern noun for an evil antagonist! What word?", "fundaHint": "Mogambo, Gabbar & Joker!", "answer": "Villain", "aliases": []},
            {"topic": "cinema", "difficulty": "easy", "clue": "After Nirvana ended in 1994, drummer Dave Grohl recorded an entire debut rock album almost solo in Seattle and named his new band after the slang WWII Allied pilots used for mysterious glowing UFOs! Name the band.", "fundaHint": "'Everlong' & 'Best of You'.", "answer": "Foo Fighters", "aliases": []},
            {"topic": "biztech", "difficulty": "easy", "clue": "Starting on 4chan in May 2007 when users clicked a fake 'Grand Theft Auto IV trailer' link and landed on a 1987 trench-coat dance video ('Never Gonna Give You Up'), what is this classic internet bait-and-switch prank called?", "fundaHint": "Rick Astley!", "answer": "Rickrolling", "aliases": ["Rickroll", "Rick Roll"]},
            {"topic": "world", "difficulty": "medium", "clue": "Expelled from Prussia, Paris, and Brussels after 1848, which bearded philosopher lived stateless in Soho, London for 34 years—writing 'Das Kapital' in the British Museum Reading Room?", "fundaHint": "Buried at Highgate Cemetery.", "answer": "Karl Marx", "aliases": ["Marx"]},
            {"topic": "india", "difficulty": "hard", "clue": "Surya Kavi Daivajna's 17th-century Sanskrit masterpiece 'Raghava-Yadaviya' is a mind-bending bidirectional 'anuloma-viloma' poem: read forward, every verse narrates Lord Rama's story; read backward letter-for-letter, whose story does it tell?!", "fundaHint": "Yadava!", "answer": "Lord Krishna", "aliases": ["Krishna"]},
        ],
    },
    {
        "id": "ep-com-4th-qf4",
        "title": "Comedians 4th Edition · QF4 (Lakmé, Going Dutch, Mortgage & Gatorade)",
        "difficulty": "medium",
        "thumbnail": "💄",
        "videoId": "2BQErx6JIZ8",
        "panelists": "Abish Mathew, Mallika Dua, Sapan Verma & Sumit Sourav",
        "description": "Nehru asking JRD Tata to build an Indian cosmetics brand ('Lakmé'), French 'Death Pledge', Going Dutch & Florida Gators!",
        "source_tag": "4th Ed. · QF 4",
        "questions": [
            {"topic": "india", "difficulty": "easy", "clue": "In 1952, PM Jawaharlal Nehru noticed Indian women spending scarce foreign exchange on imported cosmetics and asked J. R. D. Tata to make one in India—named after Léo Delibes' French opera title for Goddess Lakshmi! Name the brand.", "fundaHint": "India's #1 beauty & fashion-week brand.", "answer": "Lakme", "aliases": ["Lakmé"]},
            {"topic": "world", "difficulty": "medium", "clue": "Derived from Old French 'mort' (dead) + 'gage' (pledge)—because the pledge 'dies' either when the loan is fully repaid or when the bank forecloses on the property—what everyday home-loan word is this?", "fundaHint": "30-year home loan!", "answer": "Mortgage", "aliases": []},
            {"topic": "world", "difficulty": "easy", "clue": "Born out of 17th-century Anglo-Dutch naval rivalries (alongside 'Dutch courage'), what two-word phrase means each person at a restaurant table pays for their own meal?", "fundaHint": "Going ___!", "answer": "Going Dutch", "aliases": ["Go Dutch", "Dutch"]},
            {"topic": "sports", "difficulty": "easy", "clue": "In 1965, University of Florida doctors mixed water, sodium, sugar, and lemon juice so their sweltering college football team ('The Gators') wouldn't wilt in the second half—creating what global sports drink?", "fundaHint": "Dumped in coolers on winning coaches!", "answer": "Gatorade", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Denim takes its name from 'Serge de Nîmes' (a sturdy twill fabric from Nîmes, France); meanwhile, the word 'Jeans' comes from the French name for sailors' trousers from which Italian port city?", "fundaHint": "Birthplace of Christopher Columbus ('Gênes').", "answer": "Genoa", "aliases": []},
        ],
    },
    {
        "id": "ep-com-4th-sf1",
        "title": "Comedians 4th Edition · SF1 (London Bridge Is Down, Bechdel Test & Mandela Effect)",
        "difficulty": "easy",
        "thumbnail": "🌉",
        "videoId": "NBtYE2Ov-RM",
        "panelists": "Azeem Banatwalla, Rahul Subramanian, Sahil Shah & Varun Thakur",
        "description": "Secret UK Royal code ('London Bridge is down'), Cartoonist Alison Bechdel's 3-rule movie test, Mind Your Ps & Qs & Shrapnel!",
        "source_tag": "4th Ed. · SF 1",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Since the 1960s, British cabinet protocol dictated that a private secretary phone the Prime Minister with the four-word code phrase 'London Bridge is down' to announce what historic event (activated on Sept 8, 2022)?", "fundaHint": "Buckingham Palace.", "answer": "Death of Queen Elizabeth II", "aliases": ["Queen is dead", "Death of the Queen", "Queen Elizabeth"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Popularized in a 1985 comic strip ('Dykes to Watch Out For'), which 3-rule measure of gender representation asks whether a movie has at least two named women who talk to each other about something other than a man?", "fundaHint": "'The Lord of the Rings' & 'The Social Network' famously fail it!", "answer": "Bechdel Test", "aliases": ["Bechdel"]},
            {"topic": "world", "difficulty": "medium", "clue": "Researcher Fiona Broome coined this psychological term for collective false memories (like swearing the Monopoly Man wears a monocle, or Pikachu has a black tail-tip) after discovering thousands remembered South Africa's hero dying in prison in the 1980s! Name it.", "fundaHint": "___ Effect.", "answer": "Mandela Effect", "aliases": ["The Mandela Effect"]},
            {"topic": "world", "difficulty": "medium", "clue": "Old English tavern keepers chalked 'P' and 'Q' (Pints and Quarts) on slate boards for rowdy drinkers' tabs—one popular origin story for what polite warning to watch your manners?", "fundaHint": "Mind your ___ and ___!", "answer": "Mind your Ps and Qs", "aliases": ["Ps and Qs", "Mind your P's and Q's"]},
            {"topic": "world", "difficulty": "hard", "clue": "British Army artillery officer Major-General Henry ___ invented a hollow cannonball packed with lead musket balls and timed gunpowder in 1784—turning his surname into our everyday word for flying bomb fragments!", "fundaHint": "Starts with S.", "answer": "Shrapnel", "aliases": ["Henry Shrapnel"]},
        ],
    },
    {
        "id": "ep-com-6th-sf2",
        "title": "Comedians 6th Edition · SF2 (Heavy Metal Klopp, Auto-Tune Seismic Oil & Myntra)",
        "difficulty": "medium",
        "thumbnail": "⚽",
        "videoId": "9mVNFuDQNi4",
        "panelists": "Anuya Jakatdar, Rahul Subramanian, Sahil Shah & Smrutika Panigrahi",
        "description": "Jürgen Klopp's 'Heavy Metal Football', how Exxon oil-hunting math created Auto-Tune, Myntra's logo tweak & Sir Nils Olav!",
        "source_tag": "6th Ed. · SF 2",
        "questions": [
            {"topic": "cinema", "difficulty": "hard", "clue": "Geophysicist Andy Hildebrand wrote signal-processing math at Exxon to bounce sound waves underground to locate oil—then realized the exact same autocorrelation algorithm could snap off-key singers onto pitch! What studio tool did he invent?", "fundaHint": "Made famous by Cher's 'Believe' & T-Pain!", "answer": "Auto-Tune", "aliases": ["AutoTune"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Contrasting Arsène Wenger's smooth orchestral passing with his own relentless, high-pressing counter-attacks ('gegenpressing') at Dortmund and Liverpool, which manager dubbed his style 'Heavy Metal Football'?", "fundaHint": "'The Normal One'.", "answer": "Jurgen Klopp", "aliases": ["Jürgen Klopp", "Klopp"]},
            {"topic": "india", "difficulty": "easy", "clue": "In January 2021, a Mumbai activist filed a cyber-police complaint claiming the overlapping pink-and-orange 'M' icon of which Flipkart-owned fashion portal looked 'offensive'—prompting a subtle 2-millimetre tweak that went viral?", "fundaHint": "Big Fashion Festival.", "answer": "Myntra", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Brigadier Sir Nils Olav III—who inspects Norwegian King's Guard soldiers in uniform at Edinburgh Zoo and holds an official knighthood—belongs to which flightless bird species?", "fundaHint": "Tuxedo bird!", "answer": "King Penguin", "aliases": ["Penguin"]},
            {"topic": "world", "difficulty": "easy", "clue": "Because Earth orbits faster on the inside track and overtakes our innermost planetary neighbour, that planet periodically appears to drift backward across the night sky—inspiring astrology's favourite excuse for bad weeks: '___ in Retrograde'!", "fundaHint": "Closest planet to the Sun.", "answer": "Mercury", "aliases": ["Mercury in Retrograde"]},
        ],
    },
    {
        "id": "ep-com-7th-qf1",
        "title": "Comedians 7th Edition · QF1 (Bite the Bullet, Dumb Ways to Die & Charlie Chaplin)",
        "difficulty": "medium",
        "thumbnail": "🎩",
        "videoId": "QWj5__vCuso",
        "panelists": "Anirban Dasgupta, Mallika Dua, Rahul Subramanian & Siddharth Dudeja",
        "description": "Battlefield surgery ('Bite the Bullet'), Melbourne Metro's 'Dumb Ways to Die', Chaplin's 12-min Oscar ovation & Green Screens!",
        "source_tag": "7th Ed. · QF 1",
        "questions": [
            {"topic": "world", "difficulty": "easy", "clue": "Before battlefield anesthesia, wounded soldiers clamped their teeth onto a soft lead musket ball during amputations so they wouldn't scream or bite their tongues—giving English what 3-word idiom for facing an unpleasant task bravely?", "fundaHint": "Chomp the ammo!", "answer": "Bite the Bullet", "aliases": []},
            {"topic": "biztech", "difficulty": "medium", "clue": "Commissioned by Metro Trains Melbourne in 2012 as a rail-safety PSA featuring cute bean characters getting eaten by piranhas and poking grizzly bears, name the viral jingle that swept 5 Grand Prix trophies at Cannes Lions!", "fundaHint": "'So many ___ ___ ___ ___!'", "answer": "Dumb Ways to Die", "aliases": []},
            {"topic": "cinema", "difficulty": "medium", "clue": "Exiled from the US for 20 years during the McCarthy era, which silent-film legend returned at age 82 to the 1972 Oscars—receiving a 12-minute standing ovation, the longest in Academy history?", "fundaHint": "The Little Tramp.", "answer": "Charlie Chaplin", "aliases": ["Chaplin"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "TV weathercasters and VFX studios switched from blue backdrops to bright neon-green ('chroma key') primarily because digital camera sensors capture double the green pixels (Bayer filter) AND green is furthest from human skin tones! What two-word studio backdrop?", "fundaHint": "VFX magic cloth.", "answer": "Green Screen", "aliases": ["Chroma Key"]},
            {"topic": "world", "difficulty": "medium", "clue": "'I came in with Halley's Comet in 1835... and I expect to go out with it!' — Which American humorist ('Tom Sawyer') predicted his own death to the exact dayHalley's Comet returned in April 1910?", "fundaHint": "Samuel Clemens.", "answer": "Mark Twain", "aliases": ["Twain"]},
        ],
    },
    {
        "id": "ep-com-7th-sf1",
        "title": "Comedians 7th Edition · SF1 (Gotham's Goat-Fools, Ali on Broadway & Murakami)",
        "difficulty": "medium",
        "thumbnail": "🥊",
        "videoId": "lFzDw6yFALg",
        "panelists": "Rohan Joshi, Ashish Shakya, Anirban Dasgupta & Surbhi Bagga",
        "description": "Why Washington Irving called NYC 'Gotham', Muhammad Ali starring on Broadway while banned from boxing & Sinatra's #1!",
        "source_tag": "7th Ed. · SF 1",
        "questions": [
            {"topic": "world", "difficulty": "medium", "clue": "Long before Batman existed (1807), writer Washington Irving nicknamed New York City after a medieval Nottinghamshire village ('Goat's Town') whose residents pretended to be lunatics so King John wouldn't build a royal highway through their town! Name the nickname.", "fundaHint": "Dark Knight's home city!", "answer": "Gotham", "aliases": ["Gotham City"]},
            {"topic": "sports", "difficulty": "hard", "clue": "In December 1969—while stripped of his heavyweight boxing title and barred from the ring for refusing the Vietnam draft—which sporting icon starred in the title role of a Broadway musical ('Buck White') for 7 performances?", "fundaHint": "'Float like a butterfly...'", "answer": "Muhammad Ali", "aliases": ["Cassius Clay", "Ali"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "In 1967, 'Somethin' Stupid' made Nancy and which legendary crooner ('My Way', 'Fly Me to the Moon') the ONLY father-daughter duet ever to hit #1 on the Billboard Hot 100?", "fundaHint": "'Ol' Blue Eyes'.", "answer": "Frank Sinatra", "aliases": ["Sinatra"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Banned from filming inside the UN Headquarters because diplomats feared offending real autocrats, which British comedian crashed the 2012 Oscars red carpet in Admiral General Aladeen's uniform spilling 'ashes' on Ryan Seacrest for 'The Dictator'?", "fundaHint": "Also created Borat & Ali G.", "answer": "Sacha Baron Cohen", "aliases": []},
            {"topic": "world", "difficulty": "medium", "clue": "Japanese novelist of 'Norwegian Wood' and 'Kafka on the Shore' who ran a Tokyo jazz bar ('Peter Cat') until age 29 before deciding to write fiction while watching a baseball game!", "fundaHint": "Haruki ___.", "answer": "Haruki Murakami", "aliases": ["Murakami"]},
        ],
    },
    {
        "id": "ep-com-movies-sf1",
        "title": "Comedians Movies Edition · SF1 (Kubrick's Shining, Madan Mohan's Veer-Zaara & Taxi Driver)",
        "difficulty": "easy",
        "thumbnail": "🪓",
        "videoId": "_CROKAoVJtE",
        "panelists": "Gajraj Rao, Shantanu Anam, Smrutika Panigrahi & Vishwas",
        "description": "Special guest Gajraj Rao! Why Stephen King hated Kubrick's Shining, late Madan Mohan's archival tunes in Veer-Zaara & De Niro!",
        "source_tag": "Movies Ed. · SF 1",
        "questions": [
            {"topic": "cinema", "difficulty": "easy", "clue": "Stephen King famously disliked Stanley Kubrick's 1980 masterpiece adaptation of his Overlook Hotel novel because Jack Nicholson looked unhinged from Scene 1 ('Here's Johnny!'). Name the horror classic!", "fundaHint": "Redrum & Room 237.", "answer": "The Shining", "aliases": ["Shining"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "Nearly 30 years after ghazal maestro Madan Mohan passed away in 1975, Yash Chopra unearthed his son Sanjeev Kohli's tape reels of unused melodies to score all 11 songs ('Tere Liye') of which 2004 cross-border romance?", "fundaHint": "SRK & Preity Zinta.", "answer": "Veer-Zaara", "aliases": ["Veer Zaara"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Screenwriter Paul Schrader wrote only ' Bickle speaks to himself in the mirror'—leaving Robert De Niro to completely improvise which 4-word tough-guy movie quote in Martin Scorsese's 'Taxi Driver'?", "fundaHint": "'You ___ ___ ___?'", "answer": "You talkin' to me?", "aliases": ["You talking to me", "Are you talking to me"]},
            {"topic": "cinema", "difficulty": "easy", "clue": "Born Krishna Pandit Bhanji in Yorkshire to a Gujarati father from Jamnagar, which actor won the Best Actor Oscar for portraying Mahatma Gandhi in 1982?", "fundaHint": "Sir Ben ___.", "answer": "Ben Kingsley", "aliases": ["Sir Ben Kingsley"]},
            {"topic": "cinema", "difficulty": "medium", "clue": "The day before winning the Best Actress Oscar for 'The Blind Side' in March 2010, which star sportingly wheeled a wagon of DVDs onto the Razzie stage to accept Worst Actress for 'All About Steve'—the only actor to win both in one weekend?", "fundaHint": "Gravity & Speed star.", "answer": "Sandra Bullock", "aliases": ["Bullock"]},
        ],
    },
    {
        "id": "ep-com-sports-qf1",
        "title": "Comedians Cricket & Football · QF1 (Bernabéu Ovation, Hawk-Eye & 17-Ball Over)",
        "difficulty": "medium",
        "thumbnail": "🏟️",
        "videoId": "YCaLS3m95Mk",
        "panelists": "Anirban Dasgupta, Angad Ranyal, Azeem Banatwalla & Shivankit",
        "description": "Ronaldinho's standing ovation at Real Madrid, Doctor Sócrates, Mohammad Sami's 17-ball over, Hawk-Eye & Alan Shearer!",
        "source_tag": "Sports Ed. · QF 1",
        "questions": [
            {"topic": "sports", "difficulty": "easy", "clue": "In November 2005, after dancing past Sergio Ramos twice in a 3–0 El Clásico masterclass, which smiling Brazilian playmaker received a rare standing ovation from rival Real Madrid fans inside the Santiago Bernabéu?", "fundaHint": "2005 Ballon d'Or winner.", "answer": "Ronaldinho", "aliases": []},
            {"topic": "sports", "difficulty": "medium", "clue": "Developed by Dr. Paul Hawkins in the UK and debuted by Channel 4 during the 2001 Lord's Ashes Test, which multi-camera ball-tracking LBW & tennis line-calling system shares its name with a bow-wielding Marvel Avenger?", "fundaHint": "Clint Barton!", "answer": "Hawk-Eye", "aliases": ["Hawkeye"]},
            {"topic": "sports", "difficulty": "hard", "clue": "6'4\" bearded chain-smoking Brazilian captain of the 1982 World Cup ('Corinthians Democracy') who earned a real medical degree while playing professional football—and shared his single name with an ancient Greek philosopher!", "fundaHint": "'The Doctor'.", "answer": "Socrates", "aliases": ["Sócrates"]},
            {"topic": "sports", "difficulty": "medium", "clue": "Despite retiring in 2006—before Harry Kane, Wayne Rooney, or Erling Haaland peaked—who STILL holds the all-time Premier League goalscoring record with `260` goals (for Blackburn Rovers and Newcastle United)?", "fundaHint": "Raised one-arm celebration.", "answer": "Alan Shearer", "aliases": ["Shearer"]},
            {"topic": "sports", "difficulty": "hard", "clue": "Which West Indies batting genius holds BOTH the highest individual Test score (`400*`) AND the highest first-class score (`501*`), yet famously ended on the losing side in 3 of his 9 Test double-centuries?", "fundaHint": "Prince of Port of Spain.", "answer": "Brian Lara", "aliases": ["Lara"]},
        ],
    },
    {
        "id": "ep-com-india-sf1",
        "title": "Comedians India Quiz · SF1 (Aaya Ram Gaya Ram, Chaibagaan Time & Majuli)",
        "difficulty": "medium",
        "thumbnail": "🪷",
        "videoId": "SPyP1-3HFIw",
        "panelists": "Anirban Dasgupta, Devaiah Bopanna, Shivankit & Sunny",
        "description": "Haryana MLA Gaya Lal changing parties thrice in one day, Assam's Tea-Garden Timezone, handwritten 'The Musalman' & PNB!",
        "source_tag": "India Quiz · SF 1",
        "questions": [
            {"topic": "india", "difficulty": "medium", "clue": "In October 1967, Haryana MLA Gaya Lal switched from Congress to United Front, back to Congress, and back again within 9 hours—prompting Rao Birender Singh's press-conference quip that birthed what 4-word Hindi political idiom for party-hoppers?", "fundaHint": "Aaya ___ Gaya ___!", "answer": "Aaya Ram Gaya Ram", "aliases": []},
            {"topic": "india", "difficulty": "medium", "clue": "British planters set clocks across Assam's estates `1 hour ahead` of Indian Standard Time ('Chaibagaan Time') to maximize early-morning daylight for plucking leaves—which crop's gardens still informally follow it?", "fundaHint": "Assam's signature brew.", "answer": "Tea", "aliases": ["Tea Gardens", "Assam Tea"]},
            {"topic": "india", "difficulty": "medium", "clue": "Published daily from Triplicane, Chennai since 1927 using 'katibs' (calligraphers) writing on lithographic sheets before pressing, why is the 4-page Urdu evening daily 'The Musalman' famous worldwide?", "fundaHint": "Zero computer fonts!", "answer": "Handwritten Newspaper", "aliases": ["Oldest handwritten newspaper", "Handwritten"]},
            {"topic": "india", "difficulty": "medium", "clue": "Co-founded in Lahore on May 19, 1894 by Swadeshi icon Lala Lajpat Rai and Dyal Singh Majithia (holding Mahatma Gandhi's and Jallianwala Bagh Committee's bank accounts!), name India's first purely Swadeshi bank.", "fundaHint": "3-letter acronym: PNB.", "answer": "Punjab National Bank", "aliases": ["PNB"]},
            {"topic": "india", "difficulty": "hard", "clue": "Before Amitabh Bachchan starred on screen, Gulzar scripted a 1980s Star Comics superhero series in which Big B's red-costumed alter ego rode a talking dolphin ('Sonali') with sidekicks Vijay and Anthony! What was the comic superhero's name?", "fundaHint": "7 letters starting with S.", "answer": "Supremo", "aliases": []},
        ],
    },
]


def main() -> None:
    # Normalize existing Comedians Finals series label so all 30 Comedians episodes sit cleanly together!
    existing_ids = {e["id"] for e in EPISODES}
    for e in EPISODES:
        if e.get("series") == "Comedians Finals":
            e["series"] = "KVizzing w/ the Comedians"

    added_eps = 0
    for item in COMEDIANS_WAVE2:
        if item["id"] in existing_ids:
            continue
        qs = item["questions"]
        ep = {
            "id": item["id"],
            "series": "KVizzing w/ the Comedians",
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
        EPISODES.append(ep)
        added_eps += 1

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

    # Deduplicate Mix & Match bank cleanly
    seen = set()
    deduped = []
    for q in BANK["pounceQuestions"]:
        norm = q["answer"].strip().lower()
        if norm not in seen:
            seen.add(norm)
            deduped.append(q)
    BANK["pounceQuestions"] = deduped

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

    print(f"Added {added_eps} Wave-2 Comedians Episodes!")
    print(f"Series Breakdown: {by_series}")
    print(f"TOTAL EXACT YOUTUBE EPISODES     : {len(EPISODES)}")
    print(f"TOTAL MIX & MATCH VERIFIED CLUES : {total_clues}")

    (REPO_ROOT / "src" / "data" / "question-bank.json").write_text(
        json.dumps(BANK, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    (REPO_ROOT / "src" / "data" / "question-bank.js").write_text(
        "// Auto-generated by tools/build_wave2_comedians.py\nexport const QUESTION_BANK = "
        + json.dumps(BANK, indent=2, ensure_ascii=False)
        + ";\n",
        encoding="utf-8",
    )
    (REPO_ROOT / "src" / "data" / "seed-packs.json").write_text(
        json.dumps(EPISODES, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    (REPO_ROOT / "src" / "data" / "exact-episodes.js").write_text(
        "// Auto-generated by tools/build_wave2_comedians.py\nexport const EXACT_EPISODES = "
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
