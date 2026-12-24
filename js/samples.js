// Ready-made starter sets, written for this site.
const S = (title, description, termLang, defLang, topic, rows) => ({ title, description, termLang, defLang, topic, cards: rows.trim().split('\n').map((r) => { const [term, def] = r.split('|'); return { term: term.trim(), def: def.trim() }; }) });
export const SAMPLES = [
  S('U.S. State Capitals', 'All 50 states and their capital cities.', 'en', 'en', 'Geography', `Alabama|Montgomery
Alaska|Juneau
Arizona|Phoenix
Arkansas|Little Rock
California|Sacramento
Colorado|Denver
Connecticut|Hartford
Delaware|Dover
Florida|Tallahassee
Georgia|Atlanta
Hawaii|Honolulu
Idaho|Boise
Illinois|Springfield
Indiana|Indianapolis
Iowa|Des Moines
Kansas|Topeka
Kentucky|Frankfort
Louisiana|Baton Rouge
Maine|Augusta
Maryland|Annapolis
Massachusetts|Boston
Michigan|Lansing
Minnesota|Saint Paul
Mississippi|Jackson
Missouri|Jefferson City
Montana|Helena
Nebraska|Lincoln
Nevada|Carson City
New Hampshire|Concord
New Jersey|Trenton
New Mexico|Santa Fe
New York|Albany
North Carolina|Raleigh
North Dakota|Bismarck
Ohio|Columbus
Oklahoma|Oklahoma City
Oregon|Salem
Pennsylvania|Harrisburg
Rhode Island|Providence
South Carolina|Columbia
South Dakota|Pierre
Tennessee|Nashville
Texas|Austin
Utah|Salt Lake City
Vermont|Montpelier
Virginia|Richmond
Washington|Olympia
West Virginia|Charleston
Wisconsin|Madison
Wyoming|Cheyenne`),
  S('Spanish: Everyday Verbs', 'Twenty verbs you will meet in any first-year course.', 'es', 'en', 'Languages', `hablar|to speak
comer|to eat
vivir|to live
tener|to have
hacer|to do, to make
ir|to go
querer|to want
poder|to be able to
decir|to say
ver|to see
dar|to give
saber|to know (a fact)
conocer|to know (a person or place)
venir|to come
poner|to put
salir|to leave, to go out
escribir|to write
leer|to read
dormir|to sleep
beber|to drink`),
  S('French: First Words', 'Greetings and everyday nouns.', 'fr', 'en', 'Languages', `bonjour|hello
au revoir|goodbye
merci|thank you
s'il vous plaît|please
oui|yes
non|no
la maison|the house
le chat|the cat
le chien|the dog
l'eau|the water
le pain|the bread
le livre|the book
l'école|the school
la voiture|the car
le jour|the day
la nuit|the night`),
  S('Cell Biology', 'The parts of a cell and what they do.', 'en', 'en', 'Science', `Nucleus|Holds the cell's DNA and controls its activities
Mitochondrion|Releases energy from food by making ATP
Ribosome|Builds proteins from amino acids
Cell membrane|Controls what enters and leaves the cell
Cytoplasm|Jelly-like fluid that surrounds the organelles
Rough endoplasmic reticulum|Ribosome-covered membranes that make and transport proteins
Smooth endoplasmic reticulum|Makes lipids and breaks down toxins
Golgi apparatus|Modifies, sorts and packages proteins
Lysosome|Digests waste and worn-out parts using enzymes
Chloroplast|Carries out photosynthesis in plant cells
Cell wall|Rigid outer layer that supports plant cells
Vacuole|Stores water, nutrients and waste
Cytoskeleton|Network of fibers that gives the cell its shape
Nucleolus|Region of the nucleus where ribosomes are made
Osmosis|Diffusion of water across a selectively permeable membrane
Active transport|Movement of substances against their gradient using energy`),
  S('Elements 1–20', 'Symbols for the first twenty elements.', 'chem', 'en', 'Science', `H|Hydrogen
He|Helium
Li|Lithium
Be|Beryllium
B|Boron
C|Carbon
N|Nitrogen
O|Oxygen
F|Fluorine
Ne|Neon
Na|Sodium
Mg|Magnesium
Al|Aluminum
Si|Silicon
P|Phosphorus
S|Sulfur
Cl|Chlorine
Ar|Argon
K|Potassium
Ca|Calcium`),
  S('Bones of the Body', 'Anatomical names and where to find them.', 'en', 'en', 'Science', `Cranium|Skull
Mandible|Lower jaw
Clavicle|Collarbone
Scapula|Shoulder blade
Sternum|Breastbone
Humerus|Upper arm bone
Radius|Forearm bone on the thumb side
Ulna|Forearm bone on the little finger side
Carpals|Wrist bones
Phalanges|Finger and toe bones
Femur|Thigh bone
Patella|Kneecap
Tibia|Shin bone
Fibula|Thinner bone of the lower leg
Tarsals|Ankle bones`),
  S('Literary Devices', 'Terms for English class.', 'en', 'en', 'English', `Metaphor|A direct comparison that says one thing is another
Simile|A comparison using "like" or "as"
Personification|Giving human qualities to something that is not human
Alliteration|Repeating the same beginning consonant sound in nearby words
Hyperbole|Extreme exaggeration for effect
Onomatopoeia|A word that imitates the sound it names
Irony|A contrast between what is expected and what happens or is meant
Foreshadowing|Hints about what will happen later in a story
Symbolism|Using an object or image to stand for an idea
Oxymoron|Two contradictory words placed together
Allusion|An indirect reference to a well-known person, event or work
Imagery|Description that appeals to the senses
Theme|The central idea or message of a work
Protagonist|The main character of a story
Antagonist|The character or force that opposes the main character`),
  S('U.S. History: Key Dates', 'Milestones worth knowing by heart.', 'en', 'en', 'History', `1607|Jamestown is founded in Virginia
1773|The Boston Tea Party
1776|The Declaration of Independence is adopted
1787|The Constitutional Convention meets in Philadelphia
1803|The Louisiana Purchase
1861|The Civil War begins at Fort Sumter
1863|The Emancipation Proclamation takes effect
1865|The Civil War ends and the 13th Amendment is ratified
1920|The 19th Amendment gives women the right to vote
1929|The stock market crash begins the Great Depression
1941|Pearl Harbor is attacked and the U.S. enters World War II
1954|Brown v. Board of Education ends legal school segregation
1964|The Civil Rights Act is signed
1969|Apollo 11 lands on the Moon`),
  S('Geometry Formulas', 'Area, volume and the famous theorem.', 'en', 'math', 'Math', `Area of a circle|A = πr²
Circumference of a circle|C = 2πr
Area of a triangle|A = ½bh
Area of a rectangle|A = lw
Area of a trapezoid|A = ½(b₁ + b₂)h
Pythagorean theorem|a² + b² = c²
Volume of a cylinder|V = πr²h
Volume of a sphere|V = (4/3)πr³
Volume of a cone|V = (1/3)πr²h
Volume of a rectangular prism|V = lwh
Surface area of a sphere|SA = 4πr²
Slope between two points|m = (y₂ − y₁) / (x₂ − x₁)`),
  S('World Capitals', 'Two dozen countries from every continent.', 'en', 'en', 'Geography', `Argentina|Buenos Aires
Australia|Canberra
Austria|Vienna
Brazil|Brasília
Canada|Ottawa
Chile|Santiago
China|Beijing
Egypt|Cairo
Ethiopia|Addis Ababa
France|Paris
Germany|Berlin
Greece|Athens
India|New Delhi
Indonesia|Jakarta
Italy|Rome
Japan|Tokyo
Kenya|Nairobi
Mexico|Mexico City
New Zealand|Wellington
Norway|Oslo
Peru|Lima
Portugal|Lisbon
South Korea|Seoul
Spain|Madrid`),
];
