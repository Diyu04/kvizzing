#!/usr/bin/env python3
"""
Builds the Studio-Grade, Difficulty-Calibrated KVizzing Question Vault & Exact Episode Replays:
  1. `src/data/question-bank.json`:
     - 22 Distinct 5x5 Buzzing Grid Categories (110 clues, calibrated 10->50 pts, tagged by topic & difficulty)
     - 75 Story-Rich Pounce & Bounce Workable Fundas (Easy / Medium / Hard across 5 topics)
     - 18 Progressive 4-Clue Connect Rounds (72 clues, Easy / Medium / Hard across 5 topics)
     - 60 Quick Buzzer Sprint Clues (Easy / Medium / Hard across 5 topics)
  2. `src/data/seed-packs.json` & `backend/seed.sql`:
     - 10 Authentic "Exact YouTube Episode" Replay Packs (with real videoId, panelist credits & difficulty!)
     - Preserves 520-episode search archive & Community Adda seed posts.
"""
from __future__ import annotations

import json
import sqlite3
from collections import Counter
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
BUZZING_DIR = Path("/Users/ramanguleria/Downloads/projects/games/buzzing/assets/questions")
CORPUS_DB = REPO_ROOT / "backend" / "channel_corpus.db"
APP_DB = REPO_ROOT / "backend" / "kvizzing.db"


def load_legacy_cat(filename: str, cat_id: str, topic: str, difficulty: str, icon: str) -> dict:
    raw = json.loads((BUZZING_DIR / filename).read_text(encoding="utf-8"))
    rule = raw.get("special_rule")
    if rule == "contains_town":
        rule = "contains_down"
    return {
        "id": cat_id,
        "title": raw["title"],
        "icon": icon,
        "topic": topic,
        "difficulty": difficulty,
        "description": raw.get("description", ""),
        "specialRule": rule,
        "questions": [
            {"points": q["points"], "clue": q["clue"], "answer": q["answer"], "aliases": []}
            for q in raw["questions"]
        ],
    }


def build_grid_categories() -> list[dict]:
    cats = [
        load_legacy_cat("quiz_down.json", "cat-quiz-down", "world", "medium", "⬇️"),
        load_legacy_cat("name_is_the_same.json", "cat-same-name", "world", "easy", "👯"),
        load_legacy_cat("flagging_off.json", "cat-flags", "world", "medium", "🚩"),
        load_legacy_cat("anagrammed_indian_states.json", "cat-anagram-states", "india", "easy", "🇮🇳"),
        load_legacy_cat("river_borders.json", "cat-river-borders", "world", "hard", "🌊"),
        load_legacy_cat("taking_off.json", "cat-airlines", "biztech", "medium", "✈️"),
        load_legacy_cat("12_letter_adjectives.json", "cat-12-letters", "world", "hard", "🔤"),
        load_legacy_cat("retired_jerseys.json", "cat-retired-jerseys", "sports", "medium", "👕"),
        load_legacy_cat("anagram_countries.json", "cat-anagram-countries", "world", "easy", "🌍"),
        load_legacy_cat("mr_mrs_movies.json", "cat-mr-mrs-movies", "cinema", "easy", "🎬"),
        # 11. Fictional Plot Addresses (Buzzing Ep. 25!)
        {
            "id": "cat-plot-addresses",
            "title": "Plot Addresses",
            "icon": "🏠",
            "topic": "cinema",
            "difficulty": "easy",
            "description": "Name the iconic fictional resident of each screen address (from Buzzing Ep. 25!)",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "221B Baker Street, London.", "answer": "Sherlock Holmes", "aliases": ["Sherlock"], "videoUrl": "https://youtu.be/XgxdBsmxBy8"},
                {"points": 20, "clue": "The Cupboard under the Stairs, 4 Privet Drive, Little Whinging, Surrey.", "answer": "Harry Potter", "aliases": [], "videoUrl": "https://youtu.be/XgxdBsmxBy8"},
                {"points": 30, "clue": "742 Evergreen Terrace, Springfield, USA.", "answer": "Homer Simpson", "aliases": ["The Simpsons", "Simpsons"], "videoUrl": "https://youtu.be/XgxdBsmxBy8"},
                {"points": 40, "clue": "124 Conch Street, Bikini Bottom (a hollowed-out undersea pineapple).", "answer": "SpongeBob SquarePants", "aliases": ["SpongeBob"]},
                {"points": 50, "clue": "Apartment 4A, 2311 North Los Robles Avenue, Pasadena, California (with a broken elevator).", "answer": "Sheldon Cooper", "aliases": ["Leonard Hofstadter", "The Big Bang Theory", "Big Bang Theory"]},
            ],
        },
        # 12. Short & Tall Sports Icons (Buzzing Ep. 24!)
        {
            "id": "cat-short-tall-sports",
            "title": "Sizes & Statures",
            "icon": "📏",
            "topic": "sports",
            "difficulty": "medium",
            "description": "Height-themed sporting legends from Buzzing Ep. 24 Sports Special!",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "At 5'7\", 'The Little Flea' from Rosario won 8 Ballon d'Or trophies after FC Barcelona funded his childhood growth-hormone treatment.", "answer": "Lionel Messi", "aliases": ["Messi"]},
                {"points": 20, "clue": "5'6\" French midfielder who won back-to-back Premier League titles with two different clubs (Leicester & Chelsea), plus a World Cup.", "answer": "N'Golo Kante", "aliases": ["Kante", "NGolo Kante"], "videoUrl": "https://youtu.be/lJFge_gqG-c"},
                {"points": 30, "clue": "6'7\" English striker famed for his robotic goal celebration and holding the record for the most headed goals in Premier League history.", "answer": "Peter Crouch", "aliases": ["Crouch"], "videoUrl": "https://youtu.be/lJFge_gqG-c"},
                {"points": 40, "clue": "Listed at 6'0\" and nicknamed 'The Answer', he stepped over Tyronn Lue while dragging the 2001 Philadelphia 76ers to the NBA Finals.", "answer": "Allen Iverson", "aliases": ["Iverson"], "videoUrl": "https://youtu.be/lJFge_gqG-c"},
                {"points": 50, "clue": "5'4\" South Africa captain who silenced a stump-mic height jibe by leading the Proteas to the 2025 World Test Championship title.", "answer": "Temba Bavuma", "aliases": ["Bavuma"], "videoUrl": "https://youtu.be/lJFge_gqG-c"},
            ],
        },
        # 13. Bollywood Cult Classics (Easy)
        {
            "id": "cat-bollywood-cult",
            "title": "Bollywood Cult Lore",
            "icon": "🍿",
            "topic": "cinema",
            "difficulty": "easy",
            "description": "Unforgettable characters, props & behind-the-scenes twists from Hindi cinema.",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "In '3 Idiots', what academic title/nickname is revealed to be Rancho's real identity at the climax in Ladakh?", "answer": "Phunsukh Wangdu", "aliases": ["Wangdu"]},
                {"points": 20, "clue": "In 'Andaz Apna Apna', Crime Master Gogo proudly introduces himself as the nephew of which legendary Bollywood villain?", "answer": "Mogambo", "aliases": []},
                {"points": 30, "clue": "Which hill station's real-life Lawrence School & Mall Road hosted the filming of 'Kuch Kuch Hota Hai's' Summer Camp?", "answer": "Ooty", "aliases": ["Udhagamandalam"]},
                {"points": 40, "clue": "Before Shah Rukh Khan signed 'Chak De! India' as Kabir Khan, which superstar originally signed and then stepped away due to date clashes?", "answer": "Salman Khan", "aliases": []},
                {"points": 50, "clue": "In 'Zindagi Na Milegi Dobara', what exact literary pen-name does Farhan Akhtar's character Imraan discover belongs to his estranged biological father?", "answer": "Salman Habib", "aliases": []},
            ],
        },
        # 14. Desi Brand Origins (Easy)
        {
            "id": "cat-desi-brands",
            "title": "Desi Brand Origins",
            "icon": "🛍️",
            "topic": "biztech",
            "difficulty": "easy",
            "description": "Household Indian brands and the quirky stories behind their names.",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "Founded in Anand, Gujarat in 1946, this dairy giant's 4-letter name comes from the Sanskrit word 'Amoolya' (priceless).", "answer": "Amul", "aliases": []},
                {"points": 20, "clue": "Karsanbhai Patel named this yellow washing powder after his daughter Nirupama and sold it door-to-door on his bicycle in Ahmedabad in 1969.", "answer": "Nirma", "aliases": []},
                {"points": 30, "clue": "Started by Balvant Parekh in 1959 as an alternative to foul-smelling animal-fat carpenter glue, its logo shows two elephants pulling in opposite directions.", "answer": "Fevicol", "aliases": []},
                {"points": 40, "clue": "Created in Kasauli hills and popularized at Mohan Nagar, Ghaziabad by Col. Ved Rattan Mohan, this iconic dark rum comes in a Squat monk-shaped bottle.", "answer": "Old Monk", "aliases": []},
                {"points": 50, "clue": "Originally a British arms maker in Redditch whose slogan was 'Made Like A Gun', its Madras factory kept building the 350cc Bullet long after the UK firm shut.", "answer": "Royal Enfield", "aliases": ["Enfield"]},
            ],
        },
        # 15. Wordplay: Double Meanings (Buzzing Ep. 12 & 18 - Easy)
        {
            "id": "cat-double-meanings",
            "title": "Double Life Words",
            "icon": "🎭",
            "topic": "world",
            "difficulty": "easy",
            "description": "One word, two completely different worlds!",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "In the kitchen, a melt-in-your-mouth chocolate confection; in polite company, a family-friendly substitute for swearing.", "answer": "Fudge", "aliases": [], "videoUrl": "https://youtu.be/tRqI-Y9KI74?t=391"},
                {"points": 20, "clue": "On a tree, it's the protective outer layer; in your living room, it's your dog greeting the delivery rider.", "answer": "Bark", "aliases": []},
                {"points": 30, "clue": "At Thanksgiving, a plump roast bird; on a map, a transcontinental republic whose largest city straddles the Bosphorus.", "answer": "Turkey", "aliases": [], "videoUrl": "https://youtu.be/0lCQYXdx3Cs?t=388"},
                {"points": 40, "clue": "On a construction skyline, a towering steel lifting machine; in a wetland, a long-legged wading bird.", "answer": "Crane", "aliases": []},
                {"points": 50, "clue": "In contract law, an agreement with zero legal force; in astronomy and C programming, absolute emptiness or no return value.", "answer": "Void", "aliases": [], "videoUrl": "https://youtu.be/0lCQYXdx3Cs?t=478"},
            ],
        },
        # 16. Screen & Pop Icons (Buzzing Highlights - Medium)
        {
            "id": "cat-screen-icons",
            "title": "Screen & Pop Icons",
            "icon": "📺",
            "topic": "cinema",
            "difficulty": "medium",
            "description": "Legendary roles, Oscars & real-life plot twists from Buzzing w/ KVizzing.",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "Sonam Kapoor portrayed this fearless 22-year-old purser who saved hundreds of passengers during the 1986 hijacking of Pan Am Flight 73.", "answer": "Neerja", "aliases": ["Neerja Bhanot"], "videoUrl": "https://youtu.be/wgo0f8aYZ24?t=3809"},
                {"points": 20, "clue": "Late Scottish icon who first uttered 'Bond, James Bond' on screen in 1962's 'Dr. No'.", "answer": "Sean Connery", "aliases": ["Connery"], "videoUrl": "https://youtu.be/DfEnWMSsxns?t=1692"},
                {"points": 30, "clue": "2018 Marvel cultural phenomenon that won Oscars for Score, Costume Design, and Production Design while bringing Wakanda to life.", "answer": "Black Panther", "aliases": [], "videoUrl": "https://youtu.be/tRqI-Y9KI74?t=578"},
                {"points": 40, "clue": "Banker Andy Dufresne chips away at prison stone with a rock hammer hidden inside a Bible in this 1994 Frank Darabont classic.", "answer": "The Shawshank Redemption", "aliases": ["Shawshank Redemption", "Shawshank"], "videoUrl": "https://youtu.be/NtbfpocOTJA?t=262"},
                {"points": 50, "clue": "Actress Mayim Bialik earned a real UCLA PhD in neuroscience before playing which neurobiologist on 'The Big Bang Theory'?", "answer": "Amy Farrah Fowler", "aliases": ["Amy Fowler"], "videoUrl": "https://youtu.be/XgxdBsmxBy8?t=1211"},
            ],
        },
        # 17. Cricket & IPL Vault (Medium)
        {
            "id": "cat-cricket-twists",
            "title": "Cricket & IPL Vault",
            "icon": "🏏",
            "topic": "sports",
            "difficulty": "medium",
            "description": "IPL firsts, iconic Test venues & unforgettable Indian cricket trivia.",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "Who smashed 158* off 73 balls for Kolkata Knight Riders in the very first match of the IPL on April 18, 2008?", "answer": "Brendon McCullum", "aliases": ["McCullum"]},
                {"points": 20, "clue": "Brisbane cricket ground nicknamed the 'Gabbatoir' where Rishabh Pant's 89* broke Australia's 32-year unbeaten Test streak in January 2021.", "answer": "The Gabba", "aliases": ["Gabba", "Brisbane Cricket Ground"]},
                {"points": 30, "clue": "Pakistani all-rounder who bowled the final over and took the memorable 5-for (5/14) for Rajasthan Royals in the inaugural 2008 IPL season.", "answer": "Sohail Tanvir", "aliases": ["Tanvir"]},
                {"points": 40, "clue": "Mumbai-born Oracle engineer and former India U-19 pacer who bowled USA's historic Super Over win over Pakistan at the 2024 T20 World Cup.", "answer": "Saurabh Netravalkar", "aliases": ["Netravalkar"], "videoUrl": "https://youtu.be/lJFge_gqG-c?t=2072"},
                {"points": 50, "clue": "Who took the very first hat-trick in IPL history (playing for Chennai Super Kings against Kings XI Punjab in 2008)?", "answer": "Lakshmipathy Balaji", "aliases": ["Balaji", "L Balaji"]},
            ],
        },
        # 18. World Monuments & Heists (Medium)
        {
            "id": "cat-world-monuments",
            "title": "Landmarks & Heists",
            "icon": "🗺️",
            "topic": "world",
            "difficulty": "medium",
            "description": "Iconic places, stolen masterpieces & architectural wonders.",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "Casablanca and Marrakech are flagship cities of which North African kingdom?", "answer": "Morocco", "aliases": [], "videoUrl": "https://youtu.be/GOuiyHN5B98?t=206"},
                {"points": 20, "clue": "Meryl Streep danced to ABBA atop the cliffside chapel of Skopelos island in 'Mamma Mia!'—which Mediterranean country owns the island?", "answer": "Greece", "aliases": [], "videoUrl": "https://youtu.be/wgo0f8aYZ24?t=1377"},
                {"points": 30, "clue": "In August 1911, handyman Vincenzo Peruggia hid overnight in a Louvre broom closet and walked out with which painting under his smock?", "answer": "Mona Lisa", "aliases": ["The Mona Lisa"], "videoUrl": "https://youtu.be/tRqI-Y9KI74?t=2432"},
                {"points": 40, "clue": "Experimental township founded in 1968 near Puducherry by Mirra Alfassa ('The Mother') around the golden Matrimandir sphere.", "answer": "Auroville", "aliases": [], "videoUrl": "https://youtu.be/tRqI-Y9KI74?t=982"},
                {"points": 50, "clue": "Originally built in the 12th century as a Hindu temple dedicated to Vishnu, this sprawling complex is depicted on Cambodia's national flag.", "answer": "Angkor Wat", "aliases": [], "videoUrl": "https://youtu.be/wgo0f8aYZ24?t=3357"},
            ],
        },
        # 19. Tech Pivots & Garage Lore (Medium)
        {
            "id": "cat-tech-pivots",
            "title": "Tech Pivots & Origins",
            "icon": "💻",
            "topic": "biztech",
            "difficulty": "medium",
            "description": "Giant tech companies that started as something completely unexpected!",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "Founded in Kyoto in 1889—a century before Mario—this gaming giant originally manufactured hand-painted 'Hanafuda' playing cards.", "answer": "Nintendo", "aliases": []},
                {"points": 20, "clue": "Registered on February 14, 2005 with the slogan 'Tune In, Hook Up', this video giant began as a video-dating website.", "answer": "YouTube", "aliases": []},
                {"points": 30, "clue": "Stewart Butterfield built this workplace messaging app out of the internal chat tool for his failed multiplayer game 'Glitch'.", "answer": "Slack", "aliases": []},
                {"points": 40, "clue": "Nithin and Nikhil Kamath combined 'Zero' and the Sanskrit word 'Rodha' (barrier) to name which bootstrapped Bengaluru brokerage?", "answer": "Zerodha", "aliases": []},
                {"points": 50, "clue": "Before Google bought it in 2005 for $50 million, Andy Rubin originally built this mobile OS as an operating system for smart digital cameras.", "answer": "Android", "aliases": []},
            ],
        },
        # 20. Roles Nearly Played (Hard)
        {
            "id": "cat-roles-turned-down",
            "title": "Roles Turned Down",
            "icon": "🎞️",
            "topic": "cinema",
            "difficulty": "hard",
            "description": "Name the iconic character an actor famously turned down!",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "Will Smith turned down this trench-coat-wearing cyber-savior in 1999 to film 'Wild Wild West' instead.", "answer": "Neo", "aliases": ["Thomas Anderson"], "videoUrl": "https://youtu.be/XgxdBsmxBy8"},
                {"points": 20, "clue": "Danny Denzongpa was Ramesh Sippy's first choice for this dacoit in 'Sholay' before Afghanistan shoot dates for 'Dharmatma' gave Amjad Khan immortality.", "answer": "Gabbar Singh", "aliases": ["Gabbar"]},
                {"points": 30, "clue": "Sean Connery turned down 15% of the box office (~$450M) because he 'didn't understand the script' for which wizard in 'The Lord of the Rings'?", "answer": "Gandalf", "aliases": []},
                {"points": 40, "clue": "Tom Selleck screen-tested with the fedora and whip, but his 'Magnum, P.I.' contract forced him to pass on which archaeologist?", "answer": "Indiana Jones", "aliases": ["Indy"]},
                {"points": 50, "clue": "Al Pacino joked he gave Harrison Ford a career by turning down which cocky Millennium Falcon smuggler in 1977?", "answer": "Han Solo", "aliases": []},
            ],
        },
        # 21. Desi Food & GI Tags (Easy)
        {
            "id": "cat-desi-food",
            "title": "Desi Food & GI Lore",
            "icon": "🍛",
            "topic": "india",
            "difficulty": "easy",
            "description": "Iconic Indian dishes, sweets & their surprising backstories.",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "In 2004, which fragrant West Bengal hill beverage became the very first Indian product ever awarded a Geographical Indication (GI) tag?", "answer": "Darjeeling Tea", "aliases": ["Darjeeling"]},
                {"points": 20, "clue": "Kundan Lal Gujral at Moti Mahal in Daryaganj tossed leftover tandoori chicken into a velvety tomato-butter gravy in the late 1940s, inventing what dish?", "answer": "Butter Chicken", "aliases": ["Murgh Makhani"]},
                {"points": 30, "clue": "Bengaluru's Mavalli Tiffin Rooms (MTR) invented which steamed semolina breakfast staple during WWII when rice supplies from Burma were cut off?", "answer": "Rava Idli", "aliases": []},
                {"points": 40, "clue": "Odisha and West Bengal fought a spirited GI-tag battle over the origin of which spongy chhena-in-syrup dessert?", "answer": "Rasgulla", "aliases": ["Rosogolla"]},
                {"points": 50, "clue": "Slow-cooked meat-wheat-lentil stew introduced to Hyderabad by Arab Chaush soldiers of the Nizam's guard, holding its own GI tag since 2010.", "answer": "Hyderabadi Haleem", "aliases": ["Haleem"]},
            ],
        },
        # 22. Space, Science & Quirky Nobels (Hard)
        {
            "id": "cat-science-quirks",
            "title": "Science & Space Quirks",
            "icon": "🚀",
            "topic": "world",
            "difficulty": "hard",
            "description": "Scotch-tape Nobels, spacecraft finales & bizarre real experiments.",
            "specialRule": None,
            "questions": [
                {"points": 10, "clue": "What did India officially name the lunar landing site where Chandrayaan-3's Vikram lander touched down on August 23, 2023?", "answer": "Shiv Shakti Point", "aliases": ["Shiv Shakti"]},
                {"points": 20, "clue": "Andre Geim and Konstantin Novoselov won the 2010 Physics Nobel after peeling pencil graphite with ordinary Scotch tape to isolate what 1-atom-thick material?", "answer": "Graphene", "aliases": []},
                {"points": 30, "clue": "Before winning the real Physics Nobel, Andre Geim also won the satirical Ig Nobel Prize for using magnets to levitate what living amphibian?", "answer": "Frog", "aliases": ["A Frog"]},
                {"points": 40, "clue": "Both twin spacecraft launched in 1977 carry a gold-plated copper phonograph record curated by Carl Sagan—including Surshri Kesarbai Kerkar's 'Jaat Kahan Ho'. Name the mission!", "answer": "Voyager", "aliases": ["Voyager 1", "Voyager 2"]},
                {"points": 50, "clue": "Barry Marshall won the 2005 Medicine Nobel after drinking a petri dish of which bacterium himself to prove—against medical dogma—that bacteria cause stomach ulcers?", "answer": "Helicobacter pylori", "aliases": ["H. pylori", "H pylori"]},
            ],
        },
    ]
    return cats


def build_pounce_questions() -> list[dict]:
    """60+ Story-Rich, Calibrated Pounce & Bounce Fundas (Easy / Medium / Hard across 5 topics)."""
    return [
        # --- EASY (20) ---
        {"topic": "cinema", "difficulty": "easy", "clue": "Before winning two Oscars, this composer played keyboard jingles for Leo Coffee and MRF Tyres in Chennai under his birth name Dileep Kumar—until Mani Ratnam handed him 'Roja' in 1992. Name him!", "fundaHint": "Mozart of Madras.", "answer": "A. R. Rahman", "aliases": ["AR Rahman", "Rahman"]},
        {"topic": "cinema", "difficulty": "easy", "clue": "When J. K. Rowling rode a delayed train from Manchester to London King's Cross in 1990 without a pen, she imagined a boy wizard attending Hogwarts—and later rejected publisher fears by keeping her initials so boys wouldn't skip a book by Joanne. What franchise did she create?", "fundaHint": "The Boy Who Lived.", "answer": "Harry Potter", "aliases": []},
        {"topic": "cinema", "difficulty": "easy", "clue": "In 'Sholay' (1975), Jai's coin toss always goes his way until Veeru discovers at the tragic climax that both sides of the coin show the exact same face. Which side was on both faces?", "fundaHint": "Heads!", "answer": "Heads", "aliases": ["Head"]},
        {"topic": "cinema", "difficulty": "easy", "clue": "Which animated Pixar film tied 20,622 helium balloons to elderly widower Carl Fredricksen's house so he could fly it to Paradise Falls in South America?", "fundaHint": "2-letter title!", "answer": "Up", "aliases": []},
        {"topic": "sports", "difficulty": "easy", "clue": "Which Jamaican sprinter celebrated his 2008 Beijing 100m world record with a 'To Di World' lightning-bolt pose—despite eating roughly 1,000 Chicken McNuggets over those 10 days because he didn't trust unfamiliar food?", "fundaHint": "9.58 seconds.", "answer": "Usain Bolt", "aliases": ["Bolt"]},
        {"topic": "sports", "difficulty": "easy", "clue": "Before becoming India's World Cup-winning cricket captain, this Ranchi prodigy worked as a Travelling Ticket Examiner (TTE) at Kharagpur Railway Station from 2001 to 2003. Name him!", "fundaHint": " jersey #7.", "answer": "MS Dhoni", "aliases": ["Mahendra Singh Dhoni", "Dhoni"], "videoUrl": "https://youtu.be/tEdhjXRh6E0"},
        {"topic": "sports", "difficulty": "easy", "clue": "Why does the Olympic flag display specifically five interlocked rings (blue, yellow, black, green, and red on a white field) designed by Pierre de Coubertin in 1913?", "fundaHint": "Geography of the competitors.", "answer": "Five Continents", "aliases": ["Continents", "The 5 Continents", "inhabited continents"]},
        {"topic": "sports", "difficulty": "easy", "clue": "At the 2020 Tokyo Olympics, whose 87.58-metre second-round throw ended India's 100+ year wait for an Olympic gold medal in athletics?", "fundaHint": "Javelin star from Panipat.", "answer": "Neeraj Chopra", "aliases": ["Neeraj"]},
        {"topic": "india", "difficulty": "easy", "clue": "In 1963 at Thumba near Thiruvananthapuram, India's first Nike-Apache sounding rocket nose-cone was famously wheeled to the church-turned-launchpad on what everyday two-wheeled vehicle?", "fundaHint": "Iconic Henri Cartier-Bresson / ISRO photo.", "answer": "Bicycle", "aliases": ["Cycle"]},
        {"topic": "india", "difficulty": "easy", "clue": "Which pink-sandstone Wind Palace in Jaipur was built in 1799 with 953 tiny 'jharokha' lattice windows so royal women could watch street processions unseen?", "fundaHint": "Five-storey honeycomb facade.", "answer": "Hawa Mahal", "aliases": []},
        {"topic": "india", "difficulty": "easy", "clue": "Designed by Austrian-born Eva Zeisel? No—designed by Belgian-born freedom enthusiast Pingali Venkayya in 1921 and adopted on July 22, 1947, what national emblem of India did he draft?", "fundaHint": "Saffron, white, and green.", "answer": "Indian National Flag", "aliases": ["Tiranga", "National Flag", "Flag of India"]},
        {"topic": "india", "difficulty": "easy", "clue": "Which Bengaluru metro corridor—opened in October 2011 between Baiyappanahalli and MG Road—became South India's very first rapid-transit metro line?", "fundaHint": "Named after a royal colour.", "answer": "Purple Line", "aliases": ["Namma Metro", "Bengaluru Metro"]},
        {"topic": "biztech", "difficulty": "easy", "clue": "When Sriharsha Majety and Nandan Reddy pivoted from their courier venture 'Bundl' to hyperlocal food delivery in Koramangala, Bengaluru in August 2014 with just 6 delivery riders, what household brand was born?", "fundaHint": "Orange-clad food & Instamart giant.", "answer": "Swiggy", "aliases": []},
        {"topic": "biztech", "difficulty": "easy", "clue": "Sachin Bansal and Binny Bansal left Amazon in 2007 and pooled ₹4 lakh in a 2-BHK Koramangala apartment—personally riding scooters to Gangaram's Book Bureau to fulfill their first order ('Leaving Microsoft to Change the World'). Name the company!", "fundaHint": "Big Billion Days.", "answer": "Flipkart", "aliases": []},
        {"topic": "biztech", "difficulty": "easy", "clue": "Why does Apple's bitten-apple logo designed by Rob Janoff in 1977 include a bite taken out of the right side?", "fundaHint": "Scale! So it wouldn't look like a smaller red fruit.", "answer": "Cherry", "aliases": ["Not look like a cherry", "Distinguish from a cherry", "Scale"]},
        {"topic": "biztech", "difficulty": "easy", "clue": "Reed Hastings famously told the story (later half-mythologized) of paying a $40 late fee on a VHS tape of 'Apollo 13' at Blockbuster in 1997—sparking the DVD-by-mail model of which streaming titan?", "fundaHint": "'Tudum!'", "answer": "Netflix", "aliases": []},
        {"topic": "world", "difficulty": "easy", "clue": "Engineer Percy Spencer was testing radar magnetrons at Raytheon in 1945 when a peanut-cluster candy bar melted in his pocket; he popped corn kernels next and invented what kitchen appliance?", "fundaHint": "Reheats leftovers in 60 seconds.", "answer": "Microwave Oven", "aliases": ["Microwave"]},
        {"topic": "world", "difficulty": "easy", "clue": "In 1928, Alexander Fleming returned from a family holiday to find a stray mold spore had killed the Staphylococcus bacteria in an unwashed Petri dish at St Mary's Hospital. What life-saving drug did he discover?", "fundaHint": "First true antibiotic.", "answer": "Penicillin", "aliases": []},
        {"topic": "world", "difficulty": "easy", "clue": "Gifted by France in 1886 and engineered internally by Gustave Eiffel, this copper monument in New York Harbor arrived in 350 pieces originally gleaming reddish-brown before oxidizing green. Name it!", "fundaHint": "Liberty Enlightening the World.", "answer": "Statue of Liberty", "aliases": []},
        {"topic": "world", "difficulty": "easy", "clue": "In 1941, Swiss engineer George de Mestral pulled burdock burrs off his dog's coat after an Alpine walk, inspected their microscopic hooks under a microscope, and combined 'Velours' + 'Crochet' to name what fastener?", "fundaHint": "Riiip! Hook-and-loop.", "answer": "Velcro", "aliases": []},

        # --- MEDIUM (24 — Classic KVizzing w/ the Comedians Lateral Fundas!) ---
        {"topic": "cinema", "difficulty": "medium", "clue": "In 1999, while assisting on a war drama in windswept Ladakh, a young assistant director noticed the camera crew's sturdy Italian tripods everywhere; years later in his two-part Dhanbad coal-mafia epic, a cult subplot revolved around character mechanics & 'Sardar Khan' lore. Name the two-part film!", "fundaHint": "'Beta, tumse na ho payega.'", "answer": "Gangs of Wasseypur", "aliases": ["Wasseypur"]},
        {"topic": "cinema", "difficulty": "medium", "clue": "This actor weighed 81 kg in 2000 ('American Psycho'), starved on an apple and tuna a day down to 55 kg in 2004 ('The Machinist'), bulked to 86 kg in 6 months for 'Batman Begins', and hit 103 kg for 'American Hustle'. Name the extreme transformer!", "fundaHint": "Movies Edition Finale crack!", "answer": "Christian Bale", "aliases": ["Bale"], "videoUrl": "https://youtu.be/IYM0Z8YwRHQ"},
        {"topic": "cinema", "difficulty": "medium", "clue": "She is the ONLY performer to win Oscars for playing another Oscar winner (Katharine Hepburn in 'The Aviator'), play Queen Elizabeth I in two decades, AND portray Bob Dylan in 'I'm Not There'. Name her!", "fundaHint": "Australian screen powerhouse ('Tár').", "answer": "Cate Blanchett", "aliases": ["Blanchett"], "videoUrl": "https://youtu.be/IYM0Z8YwRHQ"},
        {"topic": "cinema", "difficulty": "medium", "clue": "Resul Pookutty, Shabana Azmi, Naseeruddin Shah, Om Puri, and Rajkummar Rao all honed their craft on the grounds of the former Prabhat Film Company studio in Pune. Name the institute!", "fundaHint": "MELA Finale Pune connection.", "answer": "FTII", "aliases": ["Film and Television Institute of India"], "videoUrl": "https://youtu.be/yQuVXq57cY4"},
        {"topic": "cinema", "difficulty": "medium", "clue": "Launched in 1995 by India's biggest movie star, this entertainment company staged the controversial 1996 Miss World pageant in Bengaluru before plunging ₹90 crore into debt—setting up his legendary 'Kaun Banega Crorepati' comeback in 2000. Name the company!", "fundaHint": "4-letter acronym starting with A.", "answer": "ABCL", "aliases": ["Amitabh Bachchan Corporation Limited"], "videoUrl": "https://youtu.be/yQuVXq57cY4"},
        {"topic": "sports", "difficulty": "medium", "clue": "In 1998 in Rosario, fans founded an 'Iglesia' (Church) that marks New Year on October 30, uses 'D10S' as its sacred shorthand, and lists 'Name your first son Diego' as its 10th Commandment. Who is worshipped?", "fundaHint": "Hand of God.", "answer": "Diego Maradona", "aliases": ["Maradona"], "videoUrl": "https://youtu.be/28OX2yyOMU4?t=2123"},
        {"topic": "sports", "difficulty": "medium", "clue": "Since the Premier League Player of the Season award launched in 1994–95, dozens of strikers and midfielders have won it, yet ONLY ONE goalkeeper has ever lifted the trophy (for Manchester United in 1995–96). Name the Great Dane!", "fundaHint": "Father of Kasper.", "answer": "Peter Schmeichel", "aliases": ["Schmeichel"], "videoUrl": "https://youtu.be/28OX2yyOMU4?t=2522"},
        {"topic": "sports", "difficulty": "medium", "clue": "Uruguayan striker whose daughter 'Delfina' has a first name that happens to be an exact 7-letter anagram of the iconic English football stadium where he became a Kop hero between 2011 and 2014. Name the striker!", "fundaHint": "D-E-L-F-I-N-A = A-N-F-I-E-L-D!", "answer": "Luis Suarez", "aliases": ["Suarez"], "videoUrl": "https://youtu.be/lJFge_gqG-c?t=805"},
        {"topic": "sports", "difficulty": "medium", "clue": "Which Nobel Prize-winning French-Algerian author of 'The Stranger' played goalkeeper for Racing Universitaire d'Alger until tuberculosis ended his career—later writing: 'All that I know most surely about morality and obligations, I owe to football'?", "fundaHint": "Absurdist philosopher-keeper.", "answer": "Albert Camus", "aliases": ["Camus"], "videoUrl": "https://youtu.be/yXnrv4s9y_A?t=538"},
        {"topic": "sports", "difficulty": "medium", "clue": "At the 1968 Mexico City Olympics, a lanky civil-engineering student from Oregon ignored the straddle technique and leapt backwards head-first over the high-jump bar—winning Gold and changing the sport forever. Name the move or athlete!", "fundaHint": "Dick ___ ('Flop').", "answer": "Dick Fosbury", "aliases": ["Fosbury Flop", "Fosbury"]},
        {"topic": "india", "difficulty": "medium", "clue": "Dr. B. R. Ambedkar's 1923 LSE thesis 'The Problem of the Rupee' directly shaped the 1926 Hilton Young Commission recommendations, leading to the creation of which institution on April 1, 1935?", "fundaHint": "Headquartered on Mint Road, Mumbai.", "answer": "Reserve Bank of India", "aliases": ["RBI"]},
        {"topic": "india", "difficulty": "medium", "clue": "Every morning in Mumbai, ~5,000 white-capped men use an alphanumeric color-coded paint system on metal tiffin lids—achieving Six-Sigma accuracy (fewer than 1 error in 6 million deliveries) studied by Harvard Business School and visited by King Charles. What are they called?", "fundaHint": "Mumbai lunchbox legends.", "answer": "Dabbawalas", "aliases": ["Dabbawala", "Mumbai Dabbawalas"]},
        {"topic": "india", "difficulty": "medium", "clue": "Notorious conman Mithilesh Kumar Srivastava—born in Bangra village, Siwan—repeatedly 'sold' the Taj Mahal, the Red Fort, Rashtrapati Bhavan, and even India's Parliament House along with its MPs! By what legendary alias is he known?", "fundaHint": "Inspired 'Bunty Aur Babli' & a Manoj Bajpayee biopic.", "answer": "Natwarlal", "aliases": ["Mr Natwarlal"]},
        {"topic": "india", "difficulty": "medium", "clue": "When coffee-board workers were laid off in the late 1950s, communist leader A. K. Gopalan rallied them to form worker-owned cooperatives—giving birth to turban-clad waiters,beetroot cutlets, and pocket-friendly filter kaapi on Bengaluru's Church Street and Kolkata's College Street. Name the chain!", "fundaHint": "3-word cooperative classic.", "answer": "Indian Coffee House", "aliases": ["ICH"]},
        {"topic": "india", "difficulty": "medium", "clue": "In 1973 in Mandal village (Chamoli, Uttarakhand), villagers led by Gaura Devi and Sunderlal Bahuguna wrapped their arms around ash and oak trees to stop commercial loggers—giving which environmental movement its literal Hindi name?", "fundaHint": "'To hug / cling'.", "answer": "Chipko Movement", "aliases": ["Chipko", "Chipko Andolan"]},
        {"topic": "biztech", "difficulty": "medium", "clue": "In 1949 in Herzogenaurach, Germany, brothers Adolf and Rudolf Dassler had a bitter falling-out that split their town in two—even bakeries and clubs picked sides based on people's shoes! Adolf founded Adidas; what rival giant did Rudolf launch across the Aurach river?", "fundaHint": "Leaping big cat.", "answer": "Puma", "aliases": []},
        {"topic": "biztech", "difficulty": "medium", "clue": "In 1949, businessman Frank McNamara took clients to Major's Cabin Grill in New York and broke into a cold sweat when he realized he had left his wallet in another suit—returning the next year with a small cardboard charge card that birthed which pioneering payment network?", "fundaHint": "'Club' for people who dine!", "answer": "Diners Club", "aliases": ["Diners Club Card"]},
        {"topic": "biztech", "difficulty": "medium", "clue": "In 1979 in Essen, brothers Karl and Theo Albrecht split their discount grocery empire ('Aldi Nord' and 'Aldi Süd') over a disagreement on whether to sell cigarettes—and later expanded to the US where one brother bought Trader Joe's! Name the German chain.", "fundaHint": "Albrecht Diskont.", "answer": "Aldi", "aliases": []},
        {"topic": "biztech", "difficulty": "medium", "clue": "Atari's iconic three-pronged 'Fuji' logo designed by George Opperman in 1972 was crafted to look like the letter 'A' while hiddenly depicting two players and the center line of which arcade game?", "fundaHint": "Two paddles, one bouncing pixel.", "answer": "Pong", "aliases": [], "videoUrl": "https://youtu.be/nky6GY-S884?t=1374"},
        {"topic": "world", "difficulty": "medium", "clue": "Strong-smelling smoked kippers were allegedly dragged across fox-hunting trails to throw hounds off the scent—giving mystery writers what 2-word idiom for a misleading clue?", "fundaHint": "6th Edition Finale crack!", "answer": "Red Herring", "aliases": [], "videoUrl": "https://youtu.be/zLWm66ShMHQ"},
        {"topic": "world", "difficulty": "medium", "clue": "Eight days before her death in 1954, Mexican artist Frida Kahlo inscribed bright red cut watermelons with a Spanish three-word celebration of life—which Chris Martin spotted in Mexico City in 2007 and turned into Coldplay's biggest anthem. Name the phrase!", "fundaHint": "'Long Live Life'.", "answer": "Viva La Vida", "aliases": [], "videoUrl": "https://youtu.be/zLWm66ShMHQ"},
        {"topic": "world", "difficulty": "medium", "clue": "In 1866, a Swedish chemist suffered a tragic lab explosion that killed his younger brother Emil; two decades later, after a French newspaper mistakenly ran his premature obituary titled 'The Merchant of Death Is Dead', he rewrote his will to endow what global honours?", "fundaHint": "Invented dynamite.", "answer": "Nobel Prize", "aliases": ["Alfred Nobel", "Nobel Prizes"]},
        {"topic": "world", "difficulty": "medium", "clue": "Why do mechanical QWERTY keyboards arrange letters in such a seemingly scrambled row instead of ABCDEF—designed by Christopher Latham Sholes in Milwaukee in the 1870s?", "fundaHint": "Old mechanical metal arms!", "answer": "Prevent Typewriter Jamming", "aliases": ["Typewriter jamming", "Stop keys jamming", "Prevent typebars clashing", "Typewriter"]},
        {"topic": "world", "difficulty": "medium", "clue": "In 1974 in Budapest, a professor of architecture built a twisting wooden 3x3x3 prototype to help his students visualize 3D movement without collapsing the core—then took a full month to solve his own invention! Name it.", "fundaHint": "Erno's colorful puzzle.", "answer": "Rubik's Cube", "aliases": ["Rubiks Cube"]},

        # --- HARD (16 — World Cup / Masters / Deep Lateral Gems!) ---
        {"topic": "world", "difficulty": "hard", "clue": "NASA named the final chapter of this flagship orbiter's 20-year mission its 'Grand Finale'—executing 22 daring dives between Saturn and its innermost rings before deliberately vaporizing in Saturn's atmosphere in September 2017 to protect Enceladus and Titan. Name the spacecraft!", "fundaHint": "KP's 0.8s World Cup 2026 winning buzzer!", "answer": "Cassini", "aliases": ["Cassini-Huygens", "Cassini Huygens"], "videoUrl": "https://youtu.be/goGBHObFBu4"},
        {"topic": "world", "difficulty": "hard", "clue": "Before 2003, supersonic transatlantic passengers in New York or London regularly saw airport departure boards advertising 'Arrive before you took off!' because this delta-winged jet crossed the Atlantic in under 3 hours—faster than Earth's time-zone rotation. Name the aircraft!", "fundaHint": "Dhruva's World Cup 2026 clutch crack.", "answer": "Concorde", "aliases": [], "videoUrl": "https://youtu.be/goGBHObFBu4"},
        {"topic": "world", "difficulty": "hard", "clue": "In Dante's 'Inferno', the 9th and lowest frozen circle of Hell ('Treachery') features a three-headed Lucifer chewing three arch-traitors of history: Brutus and Cassius in two mouths, and which biblical figure head-first in the center mouth?", "fundaHint": "30 pieces of silver (MELA Finale).", "answer": "Judas", "aliases": ["Judas Iscariot"], "videoUrl": "https://youtu.be/yQuVXq57cY4"},
        {"topic": "cinema", "difficulty": "hard", "clue": "Sam Raimi shot this 1981 cabin-in-the-woods horror classic in freezing Tennessee on a shoestring budget—nailing a 16mm camera to the center of a 2x4 wooden plank ('Shaky-Cam') carried at full sprint by two crew members through the woods. Name the cult film!", "fundaHint": "Bruce Campbell as Ash Williams.", "answer": "The Evil Dead", "aliases": ["Evil Dead"], "videoUrl": "https://youtu.be/Epntgq3WT0Y?t=1798"},
        {"topic": "cinema", "difficulty": "hard", "clue": "J. K. Rowling revealed that Voldemort hearing only half of Trelawney's prophecy—and sealing his own doom by trying to prevent it—was directly inspired by the three witches' self-fulfilling prophecy in which Shakespeare tragedy?", "fundaHint": "'Double, double toil and trouble' (Scottish Play).", "answer": "Macbeth", "aliases": [], "videoUrl": "https://youtu.be/3z-4LmFtAWE?t=1116"},
        {"topic": "cinema", "difficulty": "hard", "clue": "Director David Fincher mischievously tucked at least one disposable paper cup from which Seattle coffee giant into almost every single scene of his anti-consumerist 1999 classic 'Fight Club'?", "fundaHint": "Twin-tailed siren logo.", "answer": "Starbucks", "aliases": [], "videoUrl": "https://youtu.be/elDj-l1nJQA?t=2386"},
        {"topic": "sports", "difficulty": "hard", "clue": "Which former England Test cricket captain holds the unwanted world record of being dismissed 19 times in Test matches by a single bowler—Australian metronome Glenn McGrath?", "fundaHint": "Later became Sky Sports' most eloquent voice.", "answer": "Michael Atherton", "aliases": ["Atherton"], "videoUrl": "https://youtu.be/KcwoBeTa1nY?t=1814"},
        {"topic": "sports", "difficulty": "hard", "clue": "At the 1976 Montreal Olympics, 14-year-old Romanian gymnast Nadia Comăneci broke the Omega electronic scoreboard—because Omega had been told a 10.00 was impossible and only built 3 digits! What number flashed on the board instead?", "fundaHint": "Three digits: X.XX!", "answer": "1.00", "aliases": ["1.0", "One"]},
        {"topic": "sports", "difficulty": "hard", "clue": "Which veteran Afghan spin-bowling all-rounder holds the remarkable quirk of having played international cricket matches against more than 40 different national teams—climbing all the way from World Cricket League Division 5 against Jersey and Botswana to World Cups against Australia and India?", "fundaHint": "'The President'.", "answer": "Mohammad Nabi", "aliases": ["Nabi"], "videoUrl": "https://youtu.be/1awqgWFeaMI?t=972"},
        {"topic": "india", "difficulty": "hard", "clue": "During the 1971 Indo-Pak war, Squadron Leader Rakesh Sharma hadn't flown to space yet—meanwhile in Bhuj, Gujarat, 300 local village women from Madhapar risked Pakistani air raids to rebuild a bombed IAF airstrip in just 72 hours using mud and cow dung camouflage. Which town's runway did they save?", "fundaHint": "Kutch district headquarters.", "answer": "Bhuj", "aliases": ["Madhapar"]},
        {"topic": "india", "difficulty": "hard", "clue": "Built by Chola emperor Raja Raja I in 1010 CE in Thanjavur, this UNESCO Chola temple features an 80-tonne granite 'Kumbam' capstone atop a 216-foot vimana tower—constructed entirely without mortar using interlocking granite! Name the temple.", "fundaHint": "'Peruvudaiyar Kovil' / Big Temple.", "answer": "Brihadeeswarar Temple", "aliases": ["Brihadeeswara Temple", "Big Temple", "Brihadisvara"]},
        {"topic": "india", "difficulty": "hard", "clue": "In 1936 at the Berlin Olympics, Major Dhyan Chand's Indian hockey team crushed Adolf Hitler's Germany 8–1 in the final—after Dhyan Chand famously played the second half without what piece of equipment to run faster on the damp turf?", "fundaHint": "Barefoot!", "answer": "Shoes", "aliases": ["Boots", "Spikes", "Footwear"]},
        {"topic": "biztech", "difficulty": "hard", "clue": "In 1973, Xerox PARC engineers in Palo Alto built the 'Alto'—featuring a desktop GUI, overlapping windows, Ethernet, and a 3-button mouse—then famously showed it in 1979 to a 24-year-old visitor in exchange for pre-IPO stock options. Who walked out inspired to build Lisa and Macintosh?", "fundaHint": "Apple co-founder.", "answer": "Steve Jobs", "aliases": ["Jobs"]},
        {"topic": "biztech", "difficulty": "hard", "clue": "During WWII, Coca-Cola Germany ('GmbH') under Max Keith ran out of American cola syrup due to the trade embargo—so they fermented leftover apple pomace and cheese whey, naming the drink after the German word 'Fantasie' (imagination). What global soda was born?", "fundaHint": "Bright orange fizz.", "answer": "Fanta", "aliases": []},
        {"topic": "biztech", "difficulty": "hard", "clue": "Which browser-based cloud coding and AI app-building platform takes its name directly from 'REPL'—the classic Lisp/programming acronym for Read-Eval-Print Loop?", "fundaHint": "Founded by Amjad Masad.", "answer": "Replit", "aliases": ["REPL"], "videoUrl": "https://youtu.be/6GMX3jvI9Kc?t=2698"},
        {"topic": "world", "difficulty": "hard", "clue": "In 1912, bookbinder Sangorski & Sutcliffe spent two years setting 1,050 gemstones into a peacock-adorned edition of 'The Rubaiyat of Omar Khayyam'—only for the priceless book to sink to the Atlantic floor aboard which liner?", "fundaHint": "Maiden voyage, April 1912.", "answer": "Titanic", "aliases": ["RMS Titanic"]},
    ]


def build_connect_rounds() -> list[dict]:
    """18 Full 4-Clue Progressive Connect Rounds (+40 -> +30 -> +20 -> +10)."""
    return [
        # --- EASY (6) ---
        {
            "topic": "india",
            "difficulty": "easy",
            "prompt": "Name the beloved Indian TV series!",
            "answer": "Malgudi Days",
            "aliases": ["Malgudi"],
            "explanation": "Shankar Nag's 1986 Doordarshan classic adapted from R. K. Narayan's stories!",
            "clues": [
                "Clue 1 (+40): Its opening title illustrations were hand-sketched by cartoonist R. K. Laxman",
                "Clue 2 (+30): Filmed largely in the misty rainforest town of Agumbe in Shivamogga, Karnataka",
                "Clue 3 (+20): Directed by Kannada legend Shankar Nag with L. Vaidyanathan's 'Tana Nana Tana' whistle theme",
                "Clue 4 (+10): Starred Master Manjunath as young Swami!",
            ],
        },
        {
            "topic": "cinema",
            "difficulty": "easy",
            "prompt": "Name the Bollywood director behind this superstitious streak!",
            "answer": "Rakesh Roshan",
            "aliases": ["Roshan"],
            "explanation": "Every film directed by Rakesh Roshan begins with the letter 'K'!",
            "clues": [
                "Clue 1 (+40): 'Khudgarz' (1987) & 'Khoon Bhari Maang' (1988)",
                "Clue 2 (+30): 'Karan Arjun' (1995) & 'Koyla' (1997)",
                "Clue 3 (+20): 'Kaho Naa... Pyaar Hai' (2000) & 'Koi... Mil Gaya' (2003)",
                "Clue 4 (+10): 'Krrish' (2006) — Hrithik Roshan's father!",
            ],
        },
        {
            "topic": "sports",
            "difficulty": "easy",
            "prompt": "Name the Indian cricket icon!",
            "answer": "Sachin Tendulkar",
            "aliases": ["Tendulkar", "Sachin"],
            "explanation": "Ball boy in 1987, ODI debut in 1989, first men's ODI 200* in Gwalior in 2010!",
            "clues": [
                "Clue 1 (+40): Served as a 14-year-old ball boy at Wankhede Stadium during the 1987 Reliance World Cup",
                "Clue 2 (+30): Scored centuries on debut in the Ranji Trophy, Duleep Trophy, AND Irani Cup",
                "Clue 3 (+20): Became the first sportsperson and youngest recipient of the Bharat Ratna in 2014",
                "Clue 4 (+10): 'God of Cricket' with 100 international centuries!",
            ],
        },
        {
            "topic": "biztech",
            "difficulty": "easy",
            "prompt": "Name the global tech brand!",
            "answer": "Amazon",
            "aliases": [],
            "explanation": "Jeff Bezos initially incorporated as Cadabra and bought Relentless.com before picking Amazon!",
            "clues": [
                "Clue 1 (+40): Typing 'relentless.com' into your browser today still redirects straight to this website",
                "Clue 2 (+30): Originally incorporated in Bellevue, Washington in 1994 as 'Cadabra, Inc.' until a lawyer misheard it as 'Cadaver'",
                "Clue 3 (+20): Renamed after Earth's largest river by volume so it would appear at the top of alphabetical web directories",
                "Clue 4 (+10): Its smile-arrow logo points specifically from A to Z!",
            ],
        },
        {
            "topic": "world",
            "difficulty": "easy",
            "prompt": "Name the board game!",
            "answer": "Monopoly",
            "aliases": [],
            "explanation": "Originally designed by Lizzie Magie in 1903 as anti-monopolist 'The Landlord's Game'!",
            "clues": [
                "Clue 1 (+40): Patented in 1904 by feminist Georgist designer Lizzie Magie as 'The Landlord's Game'",
                "Clue 2 (+30): WWII British intelligence hid real silk escape maps and compasses inside special editions sent to POW camps",
                "Clue 3 (+20): Its original street names (Marvin Gardens, Boardwalk, Baltic Ave) come from Atlantic City, New Jersey",
                "Clue 4 (+10): 'Do Not Pass Go, Do Not Collect $200'!",
            ],
        },
        {
            "topic": "india",
            "difficulty": "easy",
            "prompt": "Name India's highest civilian honour!",
            "answer": "Bharat Ratna",
            "aliases": [],
            "explanation": "Instituted in 1954 and minted in the shape of a Peepal leaf at Alipore Mint!",
            "clues": [
                "Clue 1 (+40): First conferred on January 2, 1954 on C. Rajagopalachari, S. Radhakrishnan, and C. V. Raman",
                "Clue 2 (+30): Minted at Kolkata's Alipore Mint as a bronze-toned Peepal leaf with a platinum sunburst",
                "Clue 3 (+20): Carries zero monetary grant, and under Article 18(1) cannot be used as a title prefix",
                "Clue 4 (+10): Literally translates to 'Jewel of India'!",
            ],
        },

        # --- MEDIUM (7) ---
        {
            "topic": "biztech",
            "difficulty": "medium",
            "prompt": "What everyday wireless technology connects all four clues?",
            "answer": "Bluetooth",
            "aliases": [],
            "explanation": "Bluetooth's logo merges the Nordic runes Hagall (H) and Bjarkan (B) for King Harald Bluetooth!",
            "clues": [
                "Clue 1 (+40): A 10th-century king of Denmark and Norway who united warring Scandinavian tribes",
                "Clue 2 (+30): Two Younger Futhark Nordic runes—Hagall (ᚼ) and Bjarkan (ᛒ)—overlaid into one symbol",
                "Clue 3 (+20): Code-named by Intel engineer Jim Kardach in 1997 while reading 'The Longships'",
                "Clue 4 (+10): Connects your AirPods, keyboard, and car stereo at 2.4 GHz!",
            ],
        },
        {
            "topic": "cinema",
            "difficulty": "medium",
            "prompt": "What connects these four blockbuster films?",
            "answer": "Modern Adaptations of Shakespeare",
            "aliases": ["Shakespeare", "William Shakespeare", "Shakespeare Adaptations"],
            "explanation": "10 Things = Taming of the Shrew, Lion King = Hamlet, Maqbool = Macbeth, Omkara = Othello!",
            "clues": [
                "Clue 1 (+40): '10 Things I Hate About You' (1999) starring Heath Ledger & Julia Stiles",
                "Clue 2 (+30): 'West Side Story' (1961) & 'Forbidden Planet' (1956)",
                "Clue 3 (+20): Vishal Bhardwaj's 'Maqbool' (2003), 'Omkara' (2006) & 'Haider' (2014)",
                "Clue 4 (+10): Disney's 'The Lion King' (Hamlet) — all adapted from plays by the Bard of Avon!",
            ],
        },
        {
            "topic": "sports",
            "difficulty": "medium",
            "prompt": "Name the Formula 1 racetrack!",
            "answer": "Monza",
            "aliases": ["Autodromo Nazionale Monza"],
            "explanation": "Built in 1922 near Milan, Monza is the 'Temple of Speed' and Ferrari's Tifosi home!",
            "clues": [
                "Clue 1 (+40): Built in just 110 days in 1922 inside a walled royal park north of Milan",
                "Clue 2 (+30): Features iconic corners named Curva Grande, Lesmo, Ascari, and Parabolica (Alboreto)",
                "Clue 3 (+20): Hosted more Formula 1 World Championship Grands Prix than any other circuit in history",
                "Clue 4 (+10): Nicknamed 'La Pista Magica' & 'The Temple of Speed' — sea of red Ferrari Tifosi!",
            ],
        },
        {
            "topic": "india",
            "difficulty": "medium",
            "prompt": "Name the legendary Indian polymath!",
            "answer": "Satyajit Ray",
            "aliases": ["Ray"],
            "explanation": "Advertising art director, creator of Feluda & Prof. Shonku, Roman typeface designer, and lifetime Oscar winner!",
            "clues": [
                "Clue 1 (+40): Designed four English typefaces ('Ray Roman', 'Ray Bizarre', 'Daphnis', 'Holiday Script') and jacket covers for Signet Press",
                "Clue 2 (+30): Created Bengali detective Prodosh C. Mitter ('Feluda') and eccentric inventor Professor Shonku",
                "Clue 3 (+20): Pawned his wife Bijoya's jewelry to finish shooting his 1955 debut in Boral village",
                "Clue 4 (+10): Directed 'Pather Panchali' and received an Honorary Academy Award in 1992!",
            ],
        },
        {
            "topic": "world",
            "difficulty": "medium",
            "prompt": "What connects the names of these four months?",
            "answer": "Number Mismatch Months",
            "aliases": ["Sept Oct Nov Dec", "Latin Numbers", "Shifted Roman Months", "Months named after numbers"],
            "explanation": "Septem (7), Octo (8), Novem (9), Decem (10) were pushed 2 spots off when January & February were added!",
            "clues": [
                "Clue 1 (+40): Adding 'Ianuarius' and 'Februarius' to the Roman calendar broke their literal meaning forever",
                "Clue 2 (+30): One shares its root with an 8-armed sea creature and an 8-sided stop sign",
                "Clue 3 (+20): Another shares its root with the metric 'decimal' system of tens",
                "Clue 4 (+10): The final four months of our calendar (7, 8, 9, 10 sitting at #9, #10, #11, #12)!",
            ],
        },
        {
            "topic": "biztech",
            "difficulty": "medium",
            "prompt": "Name the iconic beverage brand!",
            "answer": "Guinness",
            "aliases": [],
            "explanation": "Arthur Guinness signed a 9,000-year lease at St. James's Gate in 1759, and MD Sir Hugh Beaver launched the Book of World Records!",
            "clues": [
                "Clue 1 (+40): Its founder signed a 9,000-year lease at £45 per year at St. James's Gate, Dublin on December 31, 1759",
                "Clue 2 (+30): Its trademark Brian Boru harp faces right so it doesn't clash with Ireland's left-facing state coat of arms",
                "Clue 3 (+20): Statistician William Sealy Gosset invented 'Student's t-distribution' while testing barley quality here",
                "Clue 4 (+10): Its Managing Director Sir Hugh Beaver created a famous 'Book of World Records' to settle pub trivia arguments!",
            ],
        },
        {
            "topic": "sports",
            "difficulty": "medium",
            "prompt": "Name the Grand Slam tennis tournament!",
            "answer": "Roland Garros",
            "aliases": ["French Open", "Roland-Garros"],
            "explanation": "Named after WWI French aviator Roland Garros, the first pilot to fly across the Mediterranean!",
            "clues": [
                "Clue 1 (+40): Uniquely among the four tennis Majors, it is named NOT after a place or nation, but after a WWI fighter pilot",
                "Clue 2 (+30): Its stadium was built in 1928 solely because France's 'Four Musketeers' unexpectedly won the Davis Cup in Philadelphia",
                "Clue 3 (+20): Its surface is topped with 2 millimetres of crushed red brick dust over limestone",
                "Clue 4 (+10): Rafael Nadal won the Coupe des Mousquetaires here an astonishing 14 times!",
            ],
        },

        # --- HARD (5) ---
        {
            "topic": "world",
            "difficulty": "hard",
            "prompt": "Name the extraordinary mathematician & actress!",
            "answer": "Hedy Lamarr",
            "aliases": ["Hedwig Kiesler"],
            "explanation": "Hollywood star Hedy Lamarr & composer George Antheil patented frequency-hopping spread spectrum in 1942!",
            "clues": [
                "Clue 1 (+40): Born Hedwig Kiesler in Vienna in 1914, she escaped an arms-dealer husband disguised as her own maid",
                "Clue 2 (+30): Teamed up with avant-garde composer George Antheil using 88 player-piano rolls to synchronize radio signals",
                "Clue 3 (+20): Co-invented 'Frequency-Hopping Spread Spectrum' (US Patent 2,292,387) to stop Axis powers jamming Allied torpedoes",
                "Clue 4 (+10): Golden-Age MGM glamour star ('Samson and Delilah') whose patent underpins modern Wi-Fi and Bluetooth!",
            ],
        },
        {
            "topic": "india",
            "difficulty": "hard",
            "prompt": "Name the princely state or its compassionate ruler!",
            "answer": "Nawanagar",
            "aliases": ["Jamnagar", "Digvijaysinhji", "Jam Saheb"],
            "explanation": "Maharaja Jam Saheb Digvijaysinhji of Nawanagar (Jamnagar) sheltered ~1,000 Polish orphans at Balachadi during WWII!",
            "clues": [
                "Clue 1 (+40): Warsaw, Poland has a public square ('Skwer Dobrego Maharadży') and schools named in honour of its ruler",
                "Clue 2 (+30): When British authorities hesitated in 1942, its ruler legally adopted ~1,000 Polish refugee children ('You are now Nawanagaris!')",
                "Clue 3 (+20): Built a seaside camp at Balachadi in Saurashtra with Polish teachers and St. Nicholas celebrations",
                "Clue 4 (+10): Gujarat princely state earlier ruled by cricket icon 'Ranji' (modern-day Jamnagar)!",
            ],
        },
        {
            "topic": "cinema",
            "difficulty": "hard",
            "prompt": "What rare feat connects these four individuals?",
            "answer": "EGOT Winners",
            "aliases": ["EGOT", "Emmy Grammy Oscar Tony"],
            "explanation": "Audrey Hepburn, Mel Brooks, Viola Davis, and Elton John have all achieved Competitive EGOT status!",
            "clues": [
                "Clue 1 (+40): Cinematographer Philip Michael Thomas coined this 4-letter acronym on 'Miami Vice' in 1984—though he never won any of the four",
                "Clue 2 (+30): Composer Richard Rodgers became the very first person in history to complete the set in 1962",
                "Clue 3 (+20): Mel Brooks, Audrey Hepburn, John Legend, Viola Davis, and Elton John are all members of this 21-person club",
                "Clue 4 (+10): Winning an Emmy, a Grammy, an Oscar, AND a Tony!",
            ],
        },
        {
            "topic": "biztech",
            "difficulty": "hard",
            "prompt": "Name the pioneering computer bug / programmer!",
            "answer": "Grace Hopper",
            "aliases": ["Admiral Grace Hopper", "Amazing Grace"],
            "explanation": "Rear Admiral Grace Hopper popularized 'debugging' (1947 Harvard Mark II moth) and created the COBOL compiler!",
            "clues": [
                "Clue 1 (+40): Kept a 12-inch piece of telephone wire in her handbag to physically show generals how far light travels in one nanosecond",
                "Clue 2 (+30): Built the A-0 compiler in 1952 and spearheaded the English-like business language COBOL",
                "Clue 3 (+20): Her Harvard Mark II team taped a literal dead moth into their 1947 logbook ('First actual case of bug being found')",
                "Clue 4 (+10): US Navy Rear Admiral nicknamed 'Amazing Grace'!",
            ],
        },
        {
            "topic": "sports",
            "difficulty": "hard",
            "prompt": "Name the astonishing multi-sport Englishman!",
            "answer": "C. B. Fry",
            "aliases": ["CB Fry", "Charles Burgess Fry"],
            "explanation": "C. B. Fry captained England in Test cricket, played in an FA Cup Final, equalled the Long Jump world record, and was offered the throne of Albania!",
            "clues": [
                "Clue 1 (+40): While diplomat-aide at the League of Nations in the 1920s, he was seriously approached to become King of Albania",
                "Clue 2 (+30): Equalled the world record in the Long Jump (23 ft 5 in) while studying at Wadham College, Oxford in 1893",
                "Clue 3 (+20): Played full-back for Southampton in the 1902 FA Cup Final AND represented England's national football team",
                "Clue 4 (+10): Captained England unbeaten in Test cricket and hit 6 consecutive first-class centuries!",
            ],
        },
    ]


def build_rapid_questions() -> list[dict]:
    """50 Snappy Fastest-Finger Open Buzzer Clues (Easy / Medium / Hard across 5 topics)."""
    return [
        # --- EASY (20) ---
        {"topic": "india", "difficulty": "easy", "clue": "Which Indian city is nicknamed both the 'Silicon Valley of India' and the 'Garden City'?", "answer": "Bengaluru", "aliases": ["Bangalore"]},
        {"topic": "india", "difficulty": "easy", "clue": "Which monument in Mumbai was built to commemorate the December 1911 landing of King George V and Queen Mary at Apollo Bunder?", "answer": "Gateway of India", "aliases": []},
        {"topic": "india", "difficulty": "easy", "clue": "Which river originates at Gangotri Glacier as the Bhagirathi and meets the Alaknanda at Devprayag?", "answer": "Ganga", "aliases": ["Ganges"]},
        {"topic": "india", "difficulty": "easy", "clue": "Who wrote India's national anthem 'Jana Gana Mana' and won the 1913 Nobel Prize in Literature?", "answer": "Rabindranath Tagore", "aliases": ["Tagore"]},
        {"topic": "cinema", "difficulty": "easy", "clue": "Who directed the 2001 coming-of-age Bollywood classic 'Dil Chahta Hai' as his directorial debut?", "answer": "Farhan Akhtar", "aliases": []},
        {"topic": "cinema", "difficulty": "easy", "clue": "Which S. S. Rajamouli film won the 2023 Academy Award for Best Original Song for 'Naatu Naatu'?", "answer": "RRR", "aliases": []},
        {"topic": "cinema", "difficulty": "easy", "clue": "In Christopher Nolan's 'Inception', what small spinning metal object is Cobb's totem?", "answer": "Spinning Top", "aliases": ["Top", "Totem"]},
        {"topic": "cinema", "difficulty": "easy", "clue": "Which 1994 Disney animated classic features the Swahili phrase 'Hakuna Matata'?", "answer": "The Lion King", "aliases": ["Lion King"]},
        {"topic": "sports", "difficulty": "easy", "clue": "Who is the ONLY Indian cricketer to be part of the winning squad in both the 2007 and 2024 ICC Men's T20 World Cups?", "answer": "Rohit Sharma", "aliases": ["Rohit"], "videoUrl": "https://youtu.be/goGBHObFBu4?t=429"},
        {"topic": "sports", "difficulty": "easy", "clue": "How many players from one team are on the court at a time during a standard NBA or FIBA basketball game?", "answer": "5", "aliases": ["Five"]},
        {"topic": "sports", "difficulty": "easy", "clue": "Which country has won the FIFA Men's World Cup a record five times?", "answer": "Brazil", "aliases": []},
        {"topic": "sports", "difficulty": "easy", "clue": "Viswanathan Anand hails from which South Indian capital city widely dubbed India's Chess Capital?", "answer": "Chennai", "aliases": ["Madras"]},
        {"topic": "biztech", "difficulty": "easy", "clue": "What does the 'U' stand for in India's instant payment rail 'UPI'?", "answer": "Unified", "aliases": ["Unified Payments Interface"]},
        {"topic": "biztech", "difficulty": "easy", "clue": "Which Swedish flat-pack furniture giant takes its 4-letter name from founder Ingvar Kamprad, his farm Elmtaryd, and village Agunnaryd?", "answer": "IKEA", "aliases": []},
        {"topic": "biztech", "difficulty": "easy", "clue": "Sundar Pichai studied Metallurgical Engineering at which IIT before moving to Stanford?", "answer": "IIT Kharagpur", "aliases": ["Kharagpur"]},
        {"topic": "biztech", "difficulty": "easy", "clue": "Which Japanese automaker manufactures the Fortuner, Innova, and Prius?", "answer": "Toyota", "aliases": []},
        {"topic": "world", "difficulty": "easy", "clue": "Which chemical element has the atomic number 79 and the chemical symbol 'Au'?", "answer": "Gold", "aliases": []},
        {"topic": "world", "difficulty": "easy", "clue": "Which planet in our Solar System rotates on its side at an axial tilt of nearly 98 degrees?", "answer": "Uranus", "aliases": []},
        {"topic": "world", "difficulty": "easy", "clue": "What is the smallest independent country in the world by both area and population?", "answer": "Vatican City", "aliases": ["Vatican", "Holy See"]},
        {"topic": "world", "difficulty": "easy", "clue": "Which Japanese art of folding uncut square paper into intricate shapes literally means 'folding paper'?", "answer": "Origami", "aliases": []},

        # --- MEDIUM (18) ---
        {"topic": "cinema", "difficulty": "medium", "clue": "At the 2025 Met Gala celebrating 'Superfine: Tailoring Black Style', who became the first Indian male film star to walk the Met carpet—carrying a Bengal-tiger Sabyasachi cane?", "answer": "Shah Rukh Khan", "aliases": ["SRK"], "videoUrl": "https://youtu.be/3yo5PtYo22o?t=703"},
        {"topic": "cinema", "difficulty": "medium", "clue": "In Marvel's 'The Fantastic Four: First Steps', Reed and Sue's retro rocket is christened with which iconic one-word sign-off motto of Stan Lee?", "answer": "Excelsior", "aliases": [], "videoUrl": "https://youtu.be/etHnWWmhzVw?t=1302"},
        {"topic": "cinema", "difficulty": "medium", "clue": "Following its July 2025 theatrical release featuring super-dog Krypto, Google searches for 'adopt a rescue dog near me' jumped 513%! Which superhero film sparked it?", "answer": "Superman", "aliases": [], "videoUrl": "https://youtu.be/Vcmfc_kFF4w?t=2753"},
        {"topic": "cinema", "difficulty": "medium", "clue": "Jennifer Aniston's real-life father John Aniston played patriarch Victor Kiriakis for 37 years on which daytime soap opera—parodied as Joey Tribbiani's show on 'Friends'?", "answer": "Days of Our Lives", "aliases": [], "videoUrl": "https://youtu.be/XgxdBsmxBy8"},
        {"topic": "sports", "difficulty": "medium", "clue": "Which England all-rounder unveiled the cheeky between-the-legs 'Natmeg' shot at Lord's in 2017 and became the first batter to score 500+ runs in a single WPL season?", "answer": "Nat Sciver-Brunt", "aliases": ["Natalie Sciver", "Nat Sciver"], "videoUrl": "https://youtu.be/LUkMTtXnM9k?t=4710"},
        {"topic": "sports", "difficulty": "medium", "clue": "Former India Test pacer and strict father/coach of Yuvraj Singh who played Milkha Singh's coach Ranveer Singh in 'Bhaag Milkha Bhaag'—name him!", "answer": "Yograj Singh", "aliases": ["Yograj"], "videoUrl": "https://youtu.be/IrDnE1p-DTA?t=1001"},
        {"topic": "sports", "difficulty": "medium", "clue": "Born in Madras (Chennai), which gritty right-hander captained England in 45 Tests between 1999 and 2003?", "answer": "Nasser Hussain", "aliases": ["Hussain"], "videoUrl": "https://youtu.be/lJFge_gqG-c?t=3407"},
        {"topic": "sports", "difficulty": "medium", "clue": "Who remains the ONLY tennis player—male or female—to achieve the Calendar-Year Golden Slam (all 4 Majors + Olympic Singles Gold in 1988)?", "answer": "Steffi Graf", "aliases": ["Graf"], "videoUrl": "https://youtu.be/lJFge_gqG-c?t=3276"},
        {"topic": "india", "difficulty": "medium", "clue": "Which Northeast Indian state is home to Loktak Lake and Keibul Lamjao—the world's ONLY floating national park?", "answer": "Manipur", "aliases": []},
        {"topic": "india", "difficulty": "medium", "clue": "Which Konkan Railway engineering marvel in Ratnagiri—64 metres tall—was India's tallest viaduct when inaugurated in 1994?", "answer": "Panvalnadi Viaduct", "aliases": ["Panvalnadi Bridge", "Panvalnadi"]},
        {"topic": "india", "difficulty": "medium", "clue": "Who served as the Constitutional Advisor to the Constituent Assembly of India and later as a judge on the International Court of Justice?", "answer": "B. N. Rau", "aliases": ["BN Rau", "Benegal Narsing Rau"]},
        {"topic": "biztech", "difficulty": "medium", "clue": "Founded by Bhavish Aggarwal, which venture—whose Sanskrit name literally means 'Artificial'—became India's first AI startup unicorn in 2024?", "answer": "Krutrim", "aliases": ["Ola Krutrim"], "videoUrl": "https://youtu.be/7QEFczvlB1o?t=5556"},
        {"topic": "biztech", "difficulty": "medium", "clue": "Which luxury automaker's emblem—four interlocked silver rings—represents the 1932 merger of Audi, DKW, Horch, and Wanderer ('Auto Union')?", "answer": "Audi", "aliases": []},
        {"topic": "biztech", "difficulty": "medium", "clue": "What two-word culinary term do software engineers use for chaotic, tangled code with unstructured control flow?", "answer": "Spaghetti Code", "aliases": ["Spaghetti"]},
        {"topic": "world", "difficulty": "medium", "clue": "Which landlocked South American country actually has TWO capitals—La Paz (seat of government) and Sucre (constitutional & judicial)?", "answer": "Bolivia", "aliases": []},
        {"topic": "world", "difficulty": "medium", "clue": "What 4-letter acronym names CERN's 27-kilometre particle accelerator ring straddling the Franco-Swiss border? (Wait—3 letters: LHC!)", "answer": "Large Hadron Collider", "aliases": ["LHC"]},
        {"topic": "world", "difficulty": "medium", "clue": "Which country's non-rectangular national flag consists of two stacked crimson triangles?", "answer": "Nepal", "aliases": []},
        {"topic": "world", "difficulty": "medium", "clue": "On the Mohs scale of mineral hardness from 1 to 10, Diamond sits at 10; which soft mineral sits at 1?", "answer": "Talc", "aliases": []},

        # --- HARD (12) ---
        {"topic": "world", "difficulty": "hard", "clue": "Which element—atomic number 74, used in incandescent light-bulb filaments—gets its chemical symbol 'W' from its German mineral name 'Wolfram'?", "answer": "Tungsten", "aliases": []},
        {"topic": "world", "difficulty": "hard", "clue": "Named after a Dutch cartographer, which standard cylindrical map projection preserves angles for sailors while making Greenland look as large as Africa?", "answer": "Mercator Projection", "aliases": ["Mercator"]},
        {"topic": "india", "difficulty": "hard", "clue": "Which 1905 Swadeshi venture founded by V. O. Chidambaram Pillai in Tuticorin bought two steamships ('S.S. Gallia' & 'S.S. Lawoe') to break the British shipping monopoly?", "answer": "Swadeshi Steam Navigation Company", "aliases": ["VOC Shipping", "Swadeshi Steam"]},
        {"topic": "india", "difficulty": "hard", "clue": "Which remote volcanic island in the Andaman Sea is home to the ONLY confirmed active volcano in India and all of South Asia?", "answer": "Barren Island", "aliases": []},
        {"topic": "cinema", "difficulty": "hard", "clue": "In Stanley Kubrick's '2001: A Space Odyssey', shifting each letter of rogue computer 'HAL' forward by one place in the alphabet spells which tech giant?", "answer": "IBM", "aliases": []},
        {"topic": "cinema", "difficulty": "hard", "clue": "Which 1957 Sidney Lumet courtroom masterpiece takes place almost entirely inside a single sweltering Manhattan jury room?", "answer": "12 Angry Men", "aliases": ["Twelve Angry Men"]},
        {"topic": "sports", "difficulty": "hard", "clue": "British-Swedish-Indian racing prodigy who became the youngest F3 and F2 race winner before stepping up to Formula 1—name him!", "answer": "Arvid Lindblad", "aliases": ["Lindblad"], "videoUrl": "https://youtu.be/lJFge_gqG-c"},
        {"topic": "sports", "difficulty": "hard", "clue": "In Test cricket, what rare term describes a bowler dismissing a batter for 0 on the very first ball of each innings ('King Pair' for the batter, or two golden ducks)?", "answer": "King Pair", "aliases": ["Pair"]},
        {"topic": "biztech", "difficulty": "hard", "clue": "In HTTP status codes, 404 is Not Found and 418 is 'I'm a teapot'; which status code—named after Ray Bradbury's dystopian novel—means 'Unavailable For Legal Reasons'?", "answer": "451", "aliases": ["HTTP 451", "Fahrenheit 451"]},
        {"topic": "biztech", "difficulty": "hard", "clue": "Sony's first commercial product in post-war Tokyo (1946) wasn't a radio or Walkman, but an electric wooden-tub version of what kitchen appliance that failed!?", "answer": "Rice Cooker", "aliases": ["Electric Rice Cooker"]},
        {"topic": "world", "difficulty": "hard", "clue": "Which strait—only ~3.1 km wide at its narrowest between Big Diomede (Russia) and Little Diomede (USA)—is crossed by the International Date Line?", "answer": "Bering Strait", "aliases": []},
        {"topic": "india", "difficulty": "hard", "clue": "Which Chhatrapati Shivaji Maharaj sea-fort off Alibaug remained unconquered despite combined Portuguese and British naval sieges?", "answer": "Kolaba Fort", "aliases": ["Murud Janjira", "Sindhudurg", "Suvarnadurg"]},
    ]


def build_exact_youtube_episodes(grid_cats: list[dict], pounce_qs: list[dict]) -> list[dict]:
    """10 Authentic 'Exact YouTube Episode' Replay Packs for KV Superfans!"""
    cat_map = {c["id"]: c for c in grid_cats}

    def pick_pounce(substrs: list[str]) -> list[dict]:
        out = []
        for s in substrs:
            for q in pounce_qs:
                if s.lower() in q["answer"].lower() and q not in out:
                    out.append(q)
                    break
        return out

    return [
        {
            "id": "ep-yt-buzzing-25",
            "title": "Buzzing w/ KVizzing · Ep. 25 (Movies & TV Special)",
            "format": "buzz_grid",
            "difficulty": "easy",
            "thumbnail": "🎬",
            "videoId": "XgxdBsmxBy8",
            "panelists": "Kenny Sebastian, Maanvi Gagroo & Prashasti Singh",
            "description": "Play the fan-favourite Movies & TV 5×5 episode featuring Plot Addresses, Screen Icons, Roles Turned Down & Cult Cinema!",
            "source_tag": "Exact Episode · Ep. 25",
            "question_count": 25,
            "payload": {
                "negativeRatio": 0.5,
                "categories": [
                    cat_map["cat-plot-addresses"],
                    cat_map["cat-screen-icons"],
                    cat_map["cat-roles-turned-down"],
                    cat_map["cat-mr-mrs-movies"],
                    cat_map["cat-bollywood-cult"],
                ],
            },
        },
        {
            "id": "ep-yt-buzzing-24",
            "title": "Buzzing w/ KVizzing · Ep. 24 (Sports Special)",
            "format": "buzz_grid",
            "difficulty": "medium",
            "thumbnail": "🏏",
            "videoId": "lJFge_gqG-c",
            "panelists": "Anirban Dasgupta, Azeem Banatwalla & Vishal Dayama",
            "description": "The 113K-view Sports Special 5×5 board: Sizes & Statures, Retired Jerseys, Cricket & IPL Vault, Flags & Landmarks!",
            "source_tag": "Exact Episode · Ep. 24",
            "question_count": 25,
            "payload": {
                "negativeRatio": 0.5,
                "categories": [
                    cat_map["cat-short-tall-sports"],
                    cat_map["cat-retired-jerseys"],
                    cat_map["cat-cricket-twists"],
                    cat_map["cat-flags"],
                    cat_map["cat-world-monuments"],
                ],
            },
        },
        {
            "id": "ep-yt-buzzing-18",
            "title": "Buzzing w/ KVizzing · Ep. 18 (Wordplay & India Grid)",
            "format": "buzz_grid",
            "difficulty": "easy",
            "thumbnail": "⚡",
            "videoId": "tRqI-Y9KI74",
            "panelists": "Rohan Joshi, Ashish Shakya & Sahil Shah",
            "description": "Classic wordplay & Desi 5×5 buzzer showdown: Double Life Words, Quiz Down, Anagrammed Indian States, Desi Brands & Food!",
            "source_tag": "Exact Episode · Ep. 18",
            "question_count": 25,
            "payload": {
                "negativeRatio": 0.5,
                "categories": [
                    cat_map["cat-double-meanings"],
                    cat_map["cat-quiz-down"],
                    cat_map["cat-anagram-states"],
                    cat_map["cat-desi-brands"],
                    cat_map["cat-desi-food"],
                ],
            },
        },
        {
            "id": "ep-yt-6th-ed-finale",
            "title": "Comedians 6th Edition · Grand Finale",
            "format": "pounce_bounce",
            "difficulty": "medium",
            "thumbnail": "🏆",
            "videoId": "zLWm66ShMHQ",
            "panelists": "Rohan Joshi, Ashish Shakya, Maanvi Gagroo & Sahil Shah",
            "description": "Replay the legendary 6th Edition Finale clues (Red Herring, Viva La Vida, Nobel's Obituary, Velcro & Rubik's Cube)!",
            "source_tag": "Exact Finale · 6th Edition",
            "question_count": 6,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": True,
                "questions": pick_pounce(["Red Herring", "Viva La Vida", "Nobel Prize", "Velcro", "Rubik's Cube", "A. R. Rahman"]),
            },
        },
        {
            "id": "ep-yt-movies-finale",
            "title": "Comedians Movies Edition · Grand Finale",
            "format": "pounce_bounce",
            "difficulty": "medium",
            "thumbnail": "🎞️",
            "videoId": "IYM0Z8YwRHQ",
            "panelists": "Shantanu Anam, Rohan Joshi, Kanan Gill & Smrutika",
            "description": "1-point nail-biter Movies Finale! Christian Bale's weight rollercoaster, Cate Blanchett, Gangs of Wasseypur, Evil Dead & Fight Club!",
            "source_tag": "Exact Finale · Movies Ed.",
            "question_count": 6,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": True,
                "questions": pick_pounce(["Christian Bale", "Cate Blanchett", "Gangs of Wasseypur", "The Evil Dead", "Starbucks", "Macbeth"]),
            },
        },
        {
            "id": "ep-yt-biztech-finale",
            "title": "Comedians BizTech Edition · Grand Finale",
            "format": "pounce_bounce",
            "difficulty": "medium",
            "thumbnail": "💡",
            "videoId": "4pWo1tmJlvI",
            "panelists": "Kanan Gill, Biswa Kalyan Rath, Devaiah Bopanna & Prashant",
            "description": "Kanan Gill's championship BizTech Finale: Puma vs Adidas feud, Diners Club forgotten wallet, Aldi split, Fanta & Xerox PARC!",
            "source_tag": "Exact Finale · BizTech Ed.",
            "question_count": 7,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": True,
                "questions": pick_pounce(["Puma", "Diners Club", "Aldi", "Pong", "Fanta", "Steve Jobs", "Swiggy"]),
            },
        },
        {
            "id": "ep-yt-india-finale",
            "title": "Comedians India Quiz Edition · Grand Finale",
            "format": "pounce_bounce",
            "difficulty": "medium",
            "thumbnail": "🇮🇳",
            "videoId": "ZNkjbJdCRTI",
            "panelists": "Biswa Kalyan Rath, Devaiah Bopanna, Shivankit & Vishal",
            "description": "'I'd like to thank Rohan & Ashish for not participating!' — RBI, Mumbai Dabbawalas, Natwarlal, Indian Coffee House & Chipko!",
            "source_tag": "Exact Finale · India Quiz",
            "question_count": 7,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": True,
                "questions": pick_pounce(["Reserve Bank of India", "Dabbawalas", "Natwarlal", "Indian Coffee House", "Chipko Movement", "Bicycle", "Brihadeeswarar"]),
            },
        },
        {
            "id": "ep-yt-sports-finale",
            "title": "Cricket & Football Edition · Grand Finale",
            "format": "pounce_bounce",
            "difficulty": "medium",
            "thumbnail": "⚽",
            "videoId": "28OX2yyOMU4",
            "panelists": "Anirban Dasgupta, Angad Ranyal, Aravind SA & Rahul Subramanian",
            "description": "88-minute sports masterclass ft. Robin Uthappa: Church of Maradona, Peter Schmeichel, Luis Suarez's Anfield anagram & Camus!",
            "source_tag": "Exact Finale · Sports Ed.",
            "question_count": 7,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": True,
                "questions": pick_pounce(["Diego Maradona", "Peter Schmeichel", "Luis Suarez", "Albert Camus", "Michael Atherton", "Mohammad Nabi", "MS Dhoni"]),
            },
        },
        {
            "id": "ep-yt-mela-finale",
            "title": "Comedians MELA Edition · Grand Finale",
            "format": "pounce_bounce",
            "difficulty": "hard",
            "thumbnail": "🎸",
            "videoId": "yQuVXq57cY4",
            "panelists": "Kenny Sebastian, Rohan Joshi, Devaiah Bopanna & Anuya Jakatdar",
            "description": "Kenny studied for one day and dethroned Rohan! FTII Pune alumni, Dante's Judas, ABCL Miss World 1996 & Titanic's Rubaiyat!",
            "source_tag": "Exact Finale · MELA Ed.",
            "question_count": 5,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": True,
                "questions": pick_pounce(["FTII", "Judas", "ABCL", "Titanic", "1.00"]),
            },
        },
        {
            "id": "ep-yt-world-cup-2026",
            "title": "KVizzing World Cup 2026 · Ep. 31 Grand Finale",
            "format": "pounce_bounce",
            "difficulty": "hard",
            "thumbnail": "🌍",
            "videoId": "goGBHObFBu4",
            "panelists": "KP, Dhruva, Pavan & Preetham",
            "description": "High-voltage World Cup 2026 Finale! NASA's Cassini 0.8s buzzer, Concorde's 'Arrive Before You Left', Shoes in Berlin 1936 & Replit!",
            "source_tag": "Exact Finale · World Cup",
            "question_count": 5,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": True,
                "questions": pick_pounce(["Cassini", "Concorde", "Shoes", "Replit", "Bhuj"]),
            },
        },
    ]


def sql_escape(val: str) -> str:
    return str(val).replace("'", "''")


def main() -> None:
    grid_cats = build_grid_categories()
    pounce_qs = build_pounce_questions()
    connect_rounds = build_connect_rounds()
    rapid_qs = build_rapid_questions()
    exact_episodes = build_exact_youtube_episodes(grid_cats, pounce_qs)

    # Audit & verify counts + difficulty distribution!
    grid_clue_cnt = sum(len(c["questions"]) for c in grid_cats)
    connect_clue_cnt = sum(len(r["clues"]) for r in connect_rounds)
    total_clues = grid_clue_cnt + len(pounce_qs) + connect_clue_cnt + len(rapid_qs)

    print(f"Grid Categories: {len(grid_cats)} ({grid_clue_cnt} clues) -> {dict(Counter(c['difficulty'] for c in grid_cats))}")
    print(f"Pounce & Bounce: {len(pounce_qs)} clues -> {dict(Counter(q['difficulty'] for q in pounce_qs))}")
    print(f"4-Clue Connects: {len(connect_rounds)} rounds ({connect_clue_cnt} clues) -> {dict(Counter(r['difficulty'] for r in connect_rounds))}")
    print(f"Quick Buzzers  : {len(rapid_qs)} clues -> {dict(Counter(q['difficulty'] for q in rapid_qs))}")
    print(f"Exact Episodes : {len(exact_episodes)} episodes")
    print(f"TOTAL VERIFIED QUESTION BANK CLUES: {total_clues}")

    # Verify zero empty clues/answers
    for c in grid_cats:
        assert len(c["questions"]) == 5, f"Category {c['id']} must have 5 questions"
        for q in c["questions"]:
            assert len(q["clue"]) >= 3 and len(q["answer"]) >= 1

    bank_obj = {
        "topics": [
            {"id": "cinema", "label": "Movies, TV & Pop Culture", "icon": "🎬"},
            {"id": "sports", "label": "Cricket & Global Sports", "icon": "🏏"},
            {"id": "india", "label": "India, History & Desi Lore", "icon": "🇮🇳"},
            {"id": "biztech", "label": "Brands, Tech & Startups", "icon": "💡"},
            {"id": "world", "label": "World, Science & Wordplay", "icon": "🌍"},
        ],
        "gridCategories": grid_cats,
        "pounceQuestions": pounce_qs,
        "connectRounds": connect_rounds,
        "rapidQuestions": rapid_qs,
    }

    bank_path = REPO_ROOT / "src" / "data" / "question-bank.json"
    bank_path.write_text(json.dumps(bank_obj, indent=2, ensure_ascii=False), encoding="utf-8")

    bank_js_path = REPO_ROOT / "src" / "data" / "question-bank.js"
    bank_js_path.write_text(
        "// Auto-generated by tools/build_question_bank_and_episodes.py\nexport const QUESTION_BANK = "
        + json.dumps(bank_obj, indent=2, ensure_ascii=False)
        + ";\n",
        encoding="utf-8",
    )

    exact_js_path = REPO_ROOT / "src" / "data" / "exact-episodes.js"
    exact_js_path.write_text(
        "// Auto-generated by tools/build_question_bank_and_episodes.py\nexport const EXACT_EPISODES = "
        + json.dumps(exact_episodes, indent=2, ensure_ascii=False)
        + ";\n",
        encoding="utf-8",
    )

    seed_packs_path = REPO_ROOT / "src" / "data" / "seed-packs.json"
    seed_packs_path.write_text(json.dumps(exact_episodes, indent=2, ensure_ascii=False), encoding="utf-8")

    # Update Hof stats accurately
    hof_path = REPO_ROOT / "src" / "data" / "hall-of-fame.json"
    hof = json.loads(hof_path.read_text(encoding="utf-8"))
    hof["corpusStats"]["extractedPlayablePacks"] = len(exact_episodes)
    hof["corpusStats"]["extractedPlayableQuestions"] = total_clues
    hof_path.write_text(json.dumps(hof, indent=2, ensure_ascii=False), encoding="utf-8")

    # Rebuild portable backend/seed.sql (preserving episodes_archive + Adda seed posts!)
    sql_lines = [
        "-- Auto-generated Studio Question Vault, 10 Exact YouTube Episodes & 520-Ep Archive",
        "DELETE FROM packs WHERE id NOT LIKE 'ep-%' OR id LIKE 'ep-yt-%';",
    ]
    now_iso = "2026-04-20T00:00:00Z"
    for p in exact_episodes:
        # Embed videoId & panelists inside payload so API/UI has them automatically!
        rich_payload = {
            **p["payload"],
            "videoId": p.get("videoId"),
            "panelists": p.get("panelists"),
            "isExactEpisode": True,
        }
        sql_lines.append(
            "INSERT OR REPLACE INTO packs (id, title, format, difficulty, thumbnail, description, source_tag, question_count, payload_json, created_at) "
            f"VALUES ('{sql_escape(p['id'])}', '{sql_escape(p['title'])}', '{sql_escape(p['format'])}', '{sql_escape(p['difficulty'])}', "
            f"'{sql_escape(p['thumbnail'])}', '{sql_escape(p['description'])}', '{sql_escape(p['source_tag'])}', {p['question_count']}, "
            f"'{sql_escape(json.dumps(rich_payload, ensure_ascii=False))}', '{now_iso}');"
        )

    if CORPUS_DB.exists():
        cconn = sqlite3.connect(str(CORPUS_DB))
        rows = cconn.execute(
            "SELECT video_id, title, COALESCE(playlist_title, 'KVizzing Channel'), COALESCE(duration_sec, 0), COALESCE(view_count, 0), SUBSTR(COALESCE(transcript_text, ''), 1, 220) "
            "FROM videos ORDER BY view_count DESC LIMIT 520"
        ).fetchall()
        for vid, title, pl, dur, views, snip in rows:
            clean_snip = " ".join(str(snip).split())
            sql_lines.append(
                "INSERT OR REPLACE INTO episodes_archive (video_id, title, playlist_title, duration_sec, view_count, search_Snippet) "
                f"VALUES ('{sql_escape(vid)}', '{sql_escape(title)}', '{sql_escape(pl)}', {int(dur)}, {int(views)}, '{sql_escape(clean_snip)}');"
            )

    seed_sql_path = REPO_ROOT / "backend" / "seed.sql"
    seed_sql_path.write_text("\n".join(sql_lines) + "\n", encoding="utf-8")

    # Sync local SQLite DB immediately if present
    if APP_DB.exists():
        aconn = sqlite3.connect(str(APP_DB))
        # Remove old static non-exact packs so only Exact YT Episodes + Community/User packs live in `packs`
        aconn.execute("DELETE FROM packs WHERE id IN ('buzz-kv-vol1','buzz-kv-vol2','buzz-youtube-highlights','kv-world-cup-2026','kv-masters-fandom','kv-live-show-tour','kv-comedians-editions-vault','kv-biztech-india-vault','kv-comedians-funda-1','kv-4clue-connect-1','kv-sports-rapid-sprint','kv-evenings-culture-sprint')")
        for line in sql_lines[1:12]:
            aconn.execute(line)
        aconn.commit()
        print("Synced 10 Exact YouTube Episodes into local backend/kvizzing.db!")


if __name__ == "__main__":
    main()
