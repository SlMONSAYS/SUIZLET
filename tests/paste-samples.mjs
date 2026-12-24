// Messy pastes and the cards a student would expect from each. `known` marks layouts that need a manual choice.
export const S = [];
const add = (id, group, text, want, known) => S.push({ id, group, text, want, known });

// ---- A. Quizlet exports ----
add('Q1 default export', 'quizlet', 'Mitochondria\tThe powerhouse of the cell\nRibosome\tMakes proteins\nNucleus\tControls the cell and holds DNA\n',
 [['Mitochondria','The powerhouse of the cell'],['Ribosome','Makes proteins'],['Nucleus','Controls the cell and holds DNA']]);
add('Q2 multi-line definitions', 'quizlet', 'Causes of WWI\tMilitarism\nAlliances\nImperialism\nNationalism\nTreaty of Versailles\tEnded WWI in 1919\nBlamed Germany\nLeague of Nations\tInternational peace body',
 [['Causes of WWI','Militarism\nAlliances\nImperialism\nNationalism'],['Treaty of Versailles','Ended WWI in 1919\nBlamed Germany'],['League of Nations','International peace body']]);
add('Q3 multi-line defs, long (tabs < 30% of lines)', 'quizlet', 'Stages of mitosis\tProphase\nMetaphase\nAnaphase\nTelophase\nCytokinesis\nLevels of organization\tCell\nTissue\nOrgan\nOrgan system\nOrganism\nKingdoms of life\tAnimalia\nPlantae\nFungi\nProtista\nArchaea\nBacteria',
 [['Stages of mitosis','Prophase\nMetaphase\nAnaphase\nTelophase\nCytokinesis'],['Levels of organization','Cell\nTissue\nOrgan\nOrgan system\nOrganism'],['Kingdoms of life','Animalia\nPlantae\nFungi\nProtista\nArchaea\nBacteria']]);
add('Q4 commas, colons, dashes in defs', 'quizlet', 'Bill of Rights\tFirst ten amendments: speech, religion, press\nChecks and balances\tSystem where each branch - legislative, executive, judicial - limits the others\nFederalism\tPower is shared: national = state',
 [['Bill of Rights','First ten amendments: speech, religion, press'],['Checks and balances','System where each branch - legislative, executive, judicial - limits the others'],['Federalism','Power is shared: national = state']]);
add('Q5 definition starting with a quote mark', 'quizlet', 'Laissez-faire\t"Let do"; government stays out of the economy\nMercantilism\tColonies exist to enrich the mother country\nEnlightenment\t"Age of Reason"\nSocial contract\tPeople give up some freedom for protection',
 [['Laissez-faire','"Let do"; government stays out of the economy'],['Mercantilism','Colonies exist to enrich the mother country'],['Enlightenment','"Age of Reason"'],['Social contract','People give up some freedom for protection']]);
add('Q6 unbalanced opening quote', 'quizlet', 'Irony\t"Saying one thing, meaning another\nSimile\tComparison using like or as\nMetaphor\tDirect comparison\nHyperbole\tExaggeration',
 [['Irony','"Saying one thing, meaning another'],['Simile','Comparison using like or as'],['Metaphor','Direct comparison'],['Hyperbole','Exaggeration']]);
add('Q7 blank lines inside defs', 'quizlet', 'Photosynthesis\tLight reactions\n\nCalvin cycle\nRespiration\tGlycolysis\n\nKrebs cycle\n',
 [['Photosynthesis','Light reactions\nCalvin cycle'],['Respiration','Glycolysis\nKrebs cycle']]);
add('Q8 custom export: comma + semicolon on one line', 'quizlet', 'hola,hello;adiós,goodbye;gracias,thank you;por favor,please',
 [['hola','hello'],['adiós','goodbye'],['gracias','thank you'],['por favor','please']]);
add('Q9 custom export: " - " and newline', 'quizlet', 'le chat - the cat\nle chien - the dog\nla maison - the house',
 [['le chat','the cat'],['le chien','the dog'],['la maison','the house']]);
add('Q10 image-only card (empty side)', 'quizlet', 'Femur\tThigh bone\nTibia\t\nFibula\tThin lower leg bone\n\tKneecap',
 [['Femur','Thigh bone'],['Tibia',''],['Fibula','Thin lower leg bone'],['','Kneecap']]);
add('Q11 select-all copy of a set page (terms on alternate lines)', 'quizlet', 'Biology Unit 3 Flashcards\n4.8 (12 reviews)\nFlashcards\nLearn\nTest\nMatch\nCreated by\nstudyfan22\nTerms in this set (4)\nOsmosis\nMovement of water across a membrane\nDiffusion\nMovement from high to low concentration\nActive transport\nMovement that uses energy\nSolute\nSubstance that is dissolved\nAbout us\nFor students\nPrivacy',
 [['Osmosis','Movement of water across a membrane'],['Diffusion','Movement from high to low concentration'],['Active transport','Movement that uses energy'],['Solute','Substance that is dissolved']]);
add('Q12 select-all copy, heading reads "Terms in this set" without count style', 'quizlet', 'Spanish food\nStudy with Learn\nTerms in this set\nla manzana\napple\nel pan\nbread\nla leche\nmilk',
 [['la manzana','apple'],['el pan','bread'],['la leche','milk']]);

// ---- B. Lists typed or copied ----
add('L1 vocab with spaced hyphen', 'list', 'abate - to lessen\nbenign - harmless\ncandid - honest and direct\ndearth - a lack of something',
 [['abate','to lessen'],['benign','harmless'],['candid','honest and direct'],['dearth','a lack of something']]);
add('L2 vocab with en dash, hyphenated terms', 'list', 'self-evident – obvious\nwell-to-do – wealthy\nfar-fetched – hard to believe',
 [['self-evident','obvious'],['well-to-do','wealthy'],['far-fetched','hard to believe']]);
add('L3 numbered with colon', 'list', '1. Isotope: atoms with different numbers of neutrons\n2. Ion: a charged atom\n3. Valence electron: an electron in the outer shell\n10. Molar mass: mass of one mole',
 [['Isotope','atoms with different numbers of neutrons'],['Ion','a charged atom'],['Valence electron','an electron in the outer shell'],['Molar mass','mass of one mole']]);
add('L4 heading above a colon list', 'list', 'Unit 4 Vocab\n\nInertia: resistance to change in motion\nForce: a push or pull\nFriction: force that opposes motion\nVelocity: speed with a direction',
 [['Inertia','resistance to change in motion'],['Force','a push or pull'],['Friction','force that opposes motion'],['Velocity','speed with a direction']]);
add('L5 hyphen without space before it', 'list', 'Monarchy- rule by a king or queen\nOligarchy- rule by a few\nDemocracy- rule by the people\nTheocracy- rule by religious leaders',
 [['Monarchy','rule by a king or queen'],['Oligarchy','rule by a few'],['Democracy','rule by the people'],['Theocracy','rule by religious leaders']]);
add('L6 mixed separators', 'list', 'Tariff - tax on imports\nEmbargo: ban on trade\nQuota = limit on imports\nSubsidy - government payment to producers\nInflation: rise in prices',
 [['Tariff','tax on imports'],['Embargo','ban on trade'],['Quota','limit on imports'],['Subsidy','government payment to producers'],['Inflation','rise in prices']]);
add('L7 colon terms, dash used inside definitions', 'list', 'Epithelial: covers surfaces - inside and out\nConnective: supports - bone, blood, fat\nMuscle: contracts\nNervous: sends signals - fast',
 [['Epithelial','covers surfaces - inside and out'],['Connective','supports - bone, blood, fat'],['Muscle','contracts'],['Nervous','sends signals - fast']]);
add('L8 word with part of speech, one line, no separator', 'list', 'gregarious (adj.) fond of company\nlethargy (n.) lack of energy\nmitigate (v.) to make less severe',
 [['gregarious (adj.)','fond of company'],['lethargy (n.)','lack of energy'],['mitigate (v.)','to make less severe']]);
add('L9 colon list with wrapped definition lines', 'list', 'Plate tectonics: the theory that the outer shell of the Earth is\ndivided into several plates that glide over the mantle\nSubduction: when one plate slides\nunder another plate\nFault: a crack in the crust',
 [['Plate tectonics','the theory that the outer shell of the Earth is divided into several plates that glide over the mantle'],['Subduction','when one plate slides under another plate'],['Fault','a crack in the crust']]);
add('L10 times and ratios in term/def', 'list', '1776: Declaration of Independence signed\n1787: Constitution written (ratio 9:4 to ratify)\n1803: Louisiana Purchase\n1861: Civil War begins',
 [['1776','Declaration of Independence signed'],['1787','Constitution written (ratio 9:4 to ratify)'],['1803','Louisiana Purchase'],['1861','Civil War begins']]);
add('L11 Q and A pairs', 'list', 'Q: What is the capital of France?\nA: Paris\n\nQ: What is the largest ocean?\nA: The Pacific\n\nQ: Who wrote Hamlet?\nA: Shakespeare',
 [['What is the capital of France?','Paris'],['What is the largest ocean?','The Pacific'],['Who wrote Hamlet?','Shakespeare']]);
add('L12 numbered questions, answer on next line, no blanks', 'list', '1. What does DNA stand for?\nDeoxyribonucleic acid\n2. Where is DNA found?\nIn the nucleus\n3. What shape is DNA?\nDouble helix',
 [['What does DNA stand for?','Deoxyribonucleic acid'],['Where is DNA found?','In the nucleus'],['What shape is DNA?','Double helix']]);
add('L13 terms only (word list)', 'list', 'photosynthesis\nchlorophyll\nstomata\nxylem\nphloem\ncuticle',
 [['photosynthesis',''],['chlorophyll',''],['stomata',''],['xylem',''],['phloem',''],['cuticle','']], true);

// ---- C. Tables from Word, Docs, Sheets ----
add('T1 Sheets two columns with header', 'table', 'Term\tDefinition\nAlkane\tHydrocarbon with single bonds\nAlkene\tHydrocarbon with a double bond\nAlkyne\tHydrocarbon with a triple bond',
 [['Alkane','Hydrocarbon with single bonds'],['Alkene','Hydrocarbon with a double bond'],['Alkyne','Hydrocarbon with a triple bond']]);
add('T2 Sheets with number column and example column', 'table', '1\tbellicose\tready to fight\tThe bellicose man yelled.\n2\tcogent\tconvincing\tA cogent argument.\n3\tdiffident\tshy\tHe was diffident.',
 [['bellicose','ready to fight'],['cogent','convincing'],['diffident','shy']]);
add('T3 Sheets cell with a line break (quoted)', 'table', 'Parts of a cell\t"nucleus\nmembrane\ncytoplasm"\nParts of an atom\t"proton\nneutron\nelectron"',
 [['Parts of a cell','nucleus\nmembrane\ncytoplasm'],['Parts of an atom','proton\nneutron\nelectron']]);
add('T4 Docs table pasted as plain text: each cell on its own line', 'table', 'Term\nDefinition\nSupply\nAmount producers will sell\nDemand\nAmount buyers want\nEquilibrium\nWhere supply meets demand',
 [['Supply','Amount producers will sell'],['Demand','Amount buyers want'],['Equilibrium','Where supply meets demand']]);
add('T5 two columns lined up with spaces', 'table', 'casa          house\nperro         dog\ngato          cat\nlibro rojo    red book\nmesa          table',
 [['casa','house'],['perro','dog'],['gato','cat'],['libro rojo','red book'],['mesa','table']]);
add('T6 CSV with quotes and commas', 'table', 'term,definition\nosmosis,"movement of water, across a membrane"\ndiffusion,"high to low, no energy"\nsolute,the thing dissolved',
 [['osmosis','movement of water, across a membrane'],['diffusion','high to low, no energy'],['solute','the thing dissolved']]);
add('T7 Markdown table', 'table', '| Term | Definition |\n|---|---|\n| Mean | Average |\n| Median | Middle value |\n| Mode | Most common value |',
 [['Mean','Average'],['Median','Middle value'],['Mode','Most common value']]);
add('T8 Sheets with unrecognised headers and three columns', 'table', 'Spanish\tEnglish\tNotes\ncorrer\tto run\t-er verb\nvivir\tto live\t-ir verb\nhablar\tto speak\t-ar verb',
 [['correr','to run'],['vivir','to live'],['hablar','to speak']]);

// ---- D. Simulated iPhone Live Text ----
add('P1 table read row by row, one cell per line', 'photo', 'Democracy\nRule by the people\nMonarchy\nRule by a king or queen\nTheocracy\nRule by religious leaders',
 [['Democracy','Rule by the people'],['Monarchy','Rule by a king or queen'],['Theocracy','Rule by religious leaders']]);
add('P2 columns read out of order: all terms, then all definitions', 'photo', 'Democracy\nMonarchy\nTheocracy\nOligarchy\nRule by the people\nRule by a king or queen\nRule by religious leaders\nRule by a small group',
 [['Democracy','Rule by the people'],['Monarchy','Rule by a king or queen'],['Theocracy','Rule by religious leaders'],['Oligarchy','Rule by a small group']]);
add('P3 colon list with wrapped lines and page furniture', 'photo', 'Name:\nDate:\nPeriod:\nChapter 5 Vocabulary\n1. Erosion: the wearing away of rock and\nsoil by wind or water\n2. Deposition: the dropping of sediment in\na new place\n3. Weathering: the breaking down of rock',
 [['Erosion','the wearing away of rock and soil by wind or water'],['Deposition','the dropping of sediment in a new place'],['Weathering','the breaking down of rock']]);
add('P4 one side per line, one definition wraps onto a second line', 'photo', 'Atom\nSmallest unit of matter\nMolecule\nTwo or more atoms held\ntogether by bonds\nElement\nPure substance made of one kind of atom\nCompound\nTwo or more elements joined',
 [['Atom','Smallest unit of matter'],['Molecule','Two or more atoms held together by bonds'],['Element','Pure substance made of one kind of atom'],['Compound','Two or more elements joined']]);
add('P5 odd dashes and bullets', 'photo', '• Habitat — place where an organism lives\n• Niche — role of an organism\n· Biome — large region with a climate\n• Food web —many food chains',
 [['Habitat','place where an organism lives'],['Niche','role of an organism'],['Biome','large region with a climate'],['Food web','many food chains']]);
add('P6 textbook paragraph, hard line breaks, hyphenated word', 'photo', 'Photosynthesis is the process by which plants make\nfood from sunlight. Chlorophyll is the green pig-\nment that captures light. Stomata are the small\nopenings on leaves that let gases in and out.',
 [['Photosynthesis','The process by which plants make food from sunlight'],['Chlorophyll','The green pigment that captures light'],['Stomata','The small openings on leaves that let gases in and out']]);
add('P7 numbers split from terms', 'photo', '1.\nPeninsula\nLand with water on three sides\n2.\nIsthmus\nNarrow strip joining two lands\n3.\nArchipelago\nGroup of islands',
 [['Peninsula','Land with water on three sides'],['Isthmus','Narrow strip joining two lands'],['Archipelago','Group of islands']]);

// ---- E. Notes and prose ----
add('N1 bullet notes with heading and sub-bullets', 'notes', 'The Heart\n- Atria: upper chambers\n- Ventricles: lower chambers\n- Valves: stop blood flowing backwards\nBlood Vessels\n- Arteries: carry blood away from the heart\n- Veins: carry blood to the heart',
 [['Atria','upper chambers'],['Ventricles','lower chambers'],['Valves','stop blood flowing backwards'],['Arteries','carry blood away from the heart'],['Veins','carry blood to the heart']]);
add('N2 prose paragraph, one line', 'notes', 'Osmosis is the movement of water across a membrane. Diffusion refers to the movement of particles from high to low concentration. In 1665, Robert Hooke first described cells. A solute is a substance that is dissolved in a solvent.',
 [['Osmosis','The movement of water across a membrane'],['Diffusion','The movement of particles from high to low concentration'],['1665','Robert Hooke first described cells'],['Solute','A substance that is dissolved in a solvent']]);
add('N3 messy class notes with sentences between terms', 'notes', 'Cold War notes 3/12\nRemember test is Friday!!\nContainment - US policy to stop the spread of communism\nTruman Doctrine - aid to countries fighting communism\nsee p. 412\nMarshall Plan - $13 billion to rebuild Europe\nNATO - military alliance, 1949',
 [['Containment','US policy to stop the spread of communism'],['Truman Doctrine','aid to countries fighting communism'],['Marshall Plan','$13 billion to rebuild Europe'],['NATO','military alliance, 1949']]);

// ---- F. Other languages and formulas ----
add('F1 Spanish = English with accents', 'language', 'el niño = the boy\nla niña = the girl\n¿cómo estás? = how are you?\nmañana = tomorrow, morning',
 [['el niño','the boy'],['la niña','the girl'],['¿cómo estás?','how are you?'],['mañana','tomorrow, morning']]);
add('F2 Japanese with full-width colon', 'language', '猫：cat\n犬：dog\n水：water\n学校：school',
 [['猫','cat'],['犬','dog'],['水','water'],['学校','school']]);
add('F3 Chinese, pinyin, English in tabs', 'language', '你好\tnǐ hǎo\thello\n谢谢\txièxie\tthank you\n再见\tzàijiàn\tgoodbye',
 [['你好','hello'],['谢谢','thank you'],['再见','goodbye']]);
add('F4 Arabic with dash', 'language', 'كتاب - book\nبيت - house\nماء - water',
 [['كتاب','book'],['بيت','house'],['ماء','water']]);
add('F5 formulas after a colon', 'formula', "Newton's second law: F = ma\nKinetic energy: KE = 1/2 mv^2\nOhm's law: V = IR\nPythagorean theorem: a^2 + b^2 = c^2",
 [["Newton's second law",'F = ma'],['Kinetic energy','KE = 1/2 mv^2'],["Ohm's law",'V = IR'],['Pythagorean theorem','a^2 + b^2 = c^2']]);
add('F6 chemistry with arrow in the definition', 'formula', 'Photosynthesis: 6CO2 + 6H2O → C6H12O6 + 6O2\nCombustion of methane: CH4 + 2O2 → CO2 + 2H2O\nNeutralisation: acid + base → salt + water',
 [['Photosynthesis','6CO2 + 6H2O → C6H12O6 + 6O2'],['Combustion of methane','CH4 + 2O2 → CO2 + 2H2O'],['Neutralisation','acid + base → salt + water']]);
add('F7 subtraction formulas with dash separator', 'formula', 'Net force - mass x acceleration\nProfit - revenue - cost\nChange - final - initial\nNet worth - assets - debts',
 [['Net force','mass x acceleration'],['Profit','revenue - cost'],['Change','final - initial'],['Net worth','assets - debts']]);

add('H1 export, one card with long list def', 'quizlet', 'Five pillars of Islam\tShahada\nSalat\nZakat\nSawm\nHajj\nCaliph\tSuccessor to Muhammad', [['Five pillars of Islam','Shahada\nSalat\nZakat\nSawm\nHajj'],['Caliph','Successor to Muhammad']]);
add('H2 export with quoted dialogue', 'quizlet', '"To be or not to be"\tHamlet\n"Et tu, Brute?"\tJulius Caesar\nMacbeth\t"Out, damned spot!"', [['"To be or not to be"','Hamlet'],['"Et tu, Brute?"','Julius Caesar'],['Macbeth','"Out, damned spot!"']]);
add('H3 physics formulas', 'formula', 'Density: D = m/V\nMomentum: p = mv\nWork: W = Fd\nPower: P = W/t', [['Density','D = m/V'],['Momentum','p = mv'],['Work','W = Fd'],['Power','P = W/t']]);
add('H4 dash list where definitions contain colons', 'list', 'mitosis - cell division: two identical cells\nmeiosis - cell division: four different cells\ngamete - sex cell: egg or sperm', [['mitosis','cell division: two identical cells'],['meiosis','cell division: four different cells'],['gamete','sex cell: egg or sperm']]);
add('H5 title line then dash list', 'list', 'Chapter 9 key terms\nabolition - ending slavery\nsecession - leaving the Union\nborder state - slave state that stayed in the Union', [['abolition','ending slavery'],['secession','leaving the Union'],['border state','slave state that stayed in the Union']]);
add('H6 notes with stray sentences', 'notes', 'Ecology\nQuiz on Thursday\nProducer: makes its own food\nConsumer - eats other organisms\nlook at diagram on slide 8\nDecomposer: breaks down dead matter', [['Producer','makes its own food'],['Consumer','eats other organisms'],['Decomposer','breaks down dead matter']]);
add('H7 photo worksheet, colon list, wrapped', 'photo', 'Name: ____________\nVocabulary Unit 2\n1. Latitude: distance north or south of\nthe equator\n2. Longitude: distance east or west of the\nprime meridian\n3. Climate: average weather over many years', [['Latitude','distance north or south of the equator'],['Longitude','distance east or west of the prime meridian'],['Climate','average weather over many years']]);
add('H8 photo table, columns out of order', 'photo', 'Igneous\nSedimentary\nMetamorphic\nFormed from cooled magma\nFormed from layers of sediment\nFormed by heat and pressure', [['Igneous','Formed from cooled magma'],['Sedimentary','Formed from layers of sediment'],['Metamorphic','Formed by heat and pressure']]);
add('H9 photo textbook paragraph with hard breaks', 'photo', 'An ecosystem is a community of living things and\ntheir environment. A predator is an animal that\nhunts other animals. Biodiversity refers to the\nvariety of life in an area.', [['Ecosystem','A community of living things and their environment'],['Predator','An animal that hunts other animals'],['Biodiversity','The variety of life in an area']]);
add('H10 photo alternating lines with a wrap', 'photo', 'Budget\nPlan for spending money\nCredit\nBorrowed money that must be\npaid back later\nInterest\nCost of borrowing money', [['Budget','Plan for spending money'],['Credit','Borrowed money that must be paid back later'],['Interest','Cost of borrowing money']]);
add('H11 numbered cloze-like alternate lines', 'list', '1) What is 7 x 8?\n56\n2) What is 12 squared?\n144\n3) What is the square root of 81?\n9', [['What is 7 x 8?','56'],['What is 12 squared?','144'],['What is the square root of 81?','9']]);
add('H12 German nouns with equals', 'language', 'der Hund = the dog\ndie Katze = the cat\ndas Haus = the house', [['der Hund','the dog'],['die Katze','the cat'],['das Haus','the house']]);
add('H13 Sheets, language headers', 'table', 'French\tEnglish\nmanger\tto eat\nboire\tto drink\ndormir\tto sleep', [['manger','to eat'],['boire','to drink'],['dormir','to sleep']]);
add('H14 space-aligned columns from a PDF', 'table', 'Cation     positive ion\nAnion      negative ion\nIsotope    same protons, different neutrons', [['Cation','positive ion'],['Anion','negative ion'],['Isotope','same protons, different neutrons']]);
add('H15 terms on alternate lines, single words both sides', 'photo', 'rojo\nred\nverde\ngreen\nazul\nblue', [['rojo','red'],['verde','green'],['azul','blue']]);
add('H16 bold markdown terms', 'notes', '**Osmosis** - movement of water\n**Diffusion** - spreading out of particles\n**Enzyme** - speeds up reactions', [['Osmosis','movement of water'],['Diffusion','spreading out of particles'],['Enzyme','speeds up reactions']]);

add('X1 columns out of order AND wrapped definitions', 'photo-hard', 'Igneous\nSedimentary\nMetamorphic\nFormed when magma cools\nand hardens\nFormed from layers of\nsediment\nChanged by heat and\npressure', [['Igneous','Formed when magma cools and hardens'],['Sedimentary','Formed from layers of sediment'],['Metamorphic','Changed by heat and pressure']]);
add('X2 one table cell missed by the camera', 'photo-hard', 'Budget\nPlan for spending money\nCredit\nInterest\nCost of borrowing money\nLoan\nMoney you must pay back', [['Budget','Plan for spending money'],['Credit',''],['Interest','Cost of borrowing money'],['Loan','Money you must pay back']], true);
add('X3 columns out of order, both sides short (language vocab)', 'photo-hard', 'perro\ngato\ncasa\nlibro\ndog\ncat\nhouse\nbook', [['perro','dog'],['gato','cat'],['casa','house'],['libro','book']], true);
add('X4 definition column first', 'photo-hard', 'Rule by the people\nRule by a king or queen\nRule by religious leaders\nDemocracy\nMonarchy\nTheocracy', [['Democracy','Rule by the people'],['Monarchy','Rule by a king or queen'],['Theocracy','Rule by religious leaders']]);
add('X5 wrapped line that starts with a capital', 'photo-hard', 'Marshall Plan: aid to rebuild\nWestern Europe\nNATO: alliance between the US and\nEuropean countries\nBerlin Wall: divided the city', [['Marshall Plan','aid to rebuild Western Europe'],['NATO','alliance between the US and European countries'],['Berlin Wall','divided the city']]);
add('X6 handwriting misreads in dashes and digits', 'photo-hard', '1 Atom ~ smallest unit of matter\n2 Proton . positive particle\n3 Neutron ~ no charge', [['Atom','smallest unit of matter'],['Proton','positive particle'],['Neutron','no charge']], true);

add('N01 quizlet export w/ slash and parens','quizlet','être\tto be (am/is/are)\navoir\tto have\naller\tto go\nfaire\tto do / to make',[['être','to be (am/is/are)'],['avoir','to have'],['aller','to go'],['faire','to do / to make']]);
add('N02 export, definitions side is a question','quizlet','Paris\tWhat is the capital of France?\nRome\tWhat is the capital of Italy?\n\nMadrid\tWhat is the capital of Spain?',[['Paris','What is the capital of France?'],['Rome','What is the capital of Italy?'],['Madrid','What is the capital of Spain?']]);
add('N03 page copy with stats lines','quizlet','Biology ch 3\n4.8 (12 reviews)\nFlashcards\nLearn\nTest\nMatch\nTerms in this set (3)\nenzyme\nspeeds up reactions\nsubstrate\nwhat an enzyme acts on\nactive site\nwhere the substrate binds\nOther sets by this creator\nBiology ch 4\n22 terms',[['enzyme','speeds up reactions'],['substrate','what an enzyme acts on'],['active site','where the substrate binds']]);
add('N04 study guide with roman headings','list','I. Legislative Branch\nSenate - 100 members, 6 year terms\nHouse - 435 members, 2 year terms\nII. Executive Branch\nPresident - commander in chief\nVeto - president rejects a bill',[['Senate','100 members, 6 year terms'],['House','435 members, 2 year terms'],['President','commander in chief'],['Veto','president rejects a bill']]);
add('N05 semis inside colon list','list','covalent bond: shares electrons; between nonmetals\nionic bond: transfers electrons; metal + nonmetal\nmetallic bond: sea of electrons',[['covalent bond','shares electrons; between nonmetals'],['ionic bond','transfers electrons; metal + nonmetal'],['metallic bond','sea of electrons']]);
add('N06 iPhone notes with bullets and dashes','list','• Amygdala – fear and emotion\n• Hippocampus – forms new memories\n• Cerebellum – balance, coordination\n• Medulla – breathing and heart rate',[['Amygdala','fear and emotion'],['Hippocampus','forms new memories'],['Cerebellum','balance, coordination'],['Medulla','breathing and heart rate']]);
add('N07 dates','list','1492 - Columbus reaches the Americas\n1776 - Declaration of Independence\n1865 - Civil War ends\n1920 - 19th Amendment: women vote',[['1492','Columbus reaches the Americas'],['1776','Declaration of Independence'],['1865','Civil War ends'],['1920','19th Amendment: women vote']]);
add('N08 review questions, answer after dash bullet','list','1. What is inflation?\n- A general rise in prices\n2. What is GDP?\n- The value of all goods and services produced\n3. What is a recession?\n- Two quarters of falling GDP',[['What is inflation?','A general rise in prices'],['What is GDP?','The value of all goods and services produced'],['What is a recession?','Two quarters of falling GDP']]);
add('N09 question then answer with blank lines','list','What organ pumps blood?\nThe heart\n\nWhat carries oxygen?\nRed blood cells\n\nWhat fights infection?\nWhite blood cells',[['What organ pumps blood?','The heart'],['What carries oxygen?','Red blood cells'],['What fights infection?','White blood cells']]);
add('N10 blank line between term and definition too','list','Osmosis\n\nMovement of water across a membrane\n\nDiffusion\n\nMovement of particles from high to low\n\nTurgor\n\nPressure of water inside a plant cell',[['Osmosis','Movement of water across a membrane'],['Diffusion','Movement of particles from high to low'],['Turgor','Pressure of water inside a plant cell']]);
add('N11 word doc table, 3 columns tabbed','table','Word\tPart of Speech\tDefinition\nabate\tv.\tto become less\nbolster\tv.\tto support\ncandid\tadj.\thonest',[['abate','to become less'],['bolster','to support'],['candid','honest']]);
add('N12 csv no header','table','sodium,Na\npotassium,K\niron,Fe\ngold,Au',[['sodium','Na'],['potassium','K'],['iron','Fe'],['gold','Au']]);
add('N13 csv def with commas unquoted','table','simile, compares using like or as\nmetaphor, says one thing is another\nalliteration, repeated first sounds, as in tongue twisters',[['simile','compares using like or as'],['metaphor','says one thing is another'],['alliteration','repeated first sounds, as in tongue twisters']]);
add('N14 Korean dash','language','사과 - apple\n물 - water\n학교 - school\n친구 - friend',[['사과','apple'],['물','water'],['학교','school'],['친구','friend']]);
add('N15 Spanish verbs with colon and examples','language','hablar: to speak (Yo hablo español.)\ncomer: to eat (Ella come pan.)\nvivir: to live (Vivimos aquí.)',[['hablar','to speak (Yo hablo español.)'],['comer','to eat (Ella come pan.)'],['vivir','to live (Vivimos aquí.)']]);
add('N16 pinyin in parens equals','language','你好 (nǐ hǎo) = hello\n再见 (zàijiàn) = goodbye\n谢谢 (xièxie) = thank you',[['你好 (nǐ hǎo)','hello'],['再见 (zàijiàn)','goodbye'],['谢谢 (xièxie)','thank you']]);
add('N17 photo: header, term dash, wrapped caps','photo','CHAPTER 12 REVIEW\nReconstruction - period of rebuilding the\nSouth after the Civil War\nScalawag - Southerner who supported\nReconstruction\nCarpetbagger - Northerner who moved South',[['Reconstruction','period of rebuilding the South after the Civil War'],['Scalawag','Southerner who supported Reconstruction'],['Carpetbagger','Northerner who moved South']]);
add('N18 photo: bold term then full sentence','photo','tundra A cold, treeless biome with frozen soil.\ntaiga A cold forest biome with conifers.\nsavanna A warm grassland with few trees.',[['tundra','A cold, treeless biome with frozen soil.'],['taiga','A cold forest biome with conifers.'],['savanna','A warm grassland with few trees.']], true);
add('N19 lecture notes sentences','notes','Lecture 7: Memory\nWorking memory is the system that holds information for a short time. It has a limited capacity.\nRehearsal is the process of repeating information to keep it active.\nChunking refers to grouping items into meaningful units.',[['Working memory','The system that holds information for a short time'],['Rehearsal','The process of repeating information to keep it active'],['Chunking','Grouping items into meaningful units']]);
add('N20 notes headings with nested bullets','notes','Causes of the French Revolution\n- Debt: France spent heavily on wars\n- Inequality: the Third Estate paid most taxes\nKey Events\n- Storming of the Bastille: July 14, 1789\n- Reign of Terror: mass executions under Robespierre',[['Debt','France spent heavily on wars'],['Inequality','the Third Estate paid most taxes'],['Storming of the Bastille','July 14, 1789'],['Reign of Terror','mass executions under Robespierre']]);
add('N21 trig formulas','formula','sin(30°) = 1/2\ncos(60°) = 1/2\ntan(45°) = 1\nsin(90°) = 1',[['sin(30°)','1/2'],['cos(60°)','1/2'],['tan(45°)','1'],['sin(90°)','1']]);
add('N22 colon without space','list','noun:person, place or thing\nverb:action word\nadjective:describes a noun',[['noun','person, place or thing'],['verb','action word'],['adjective','describes a noun']]);
add('N23 one card only','list','Osmosis - movement of water across a membrane',[['Osmosis','movement of water across a membrane']]);
add('N24 definition with a second line in parentheses','list','Ethos - appeal to credibility\n(trust the speaker)\nPathos - appeal to emotion\n(make them feel)\nLogos - appeal to logic\n(facts and stats)',[['Ethos','appeal to credibility (trust the speaker)'],['Pathos','appeal to emotion (make them feel)'],['Logos','appeal to logic (facts and stats)']]);

