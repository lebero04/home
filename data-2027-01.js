// January 2027 dinner menu. Same shapes as data.js; the master list is added up from dayIngr in app.js.
const P="Produce", M="Meat & Seafood", D="Dairy & Refrigerated", B="Bread & Bakery", S="Pantry";
const ing = (c, ...rows) => rows.map(([i,q]) => ({i,q,c}));

const JANUARY_2027 = {
  id:'2027-01', year:2027, month:0,
  meals:{
    1:{meal:"Pork & sauerkraut"},
    2:{meal:"Spaghetti & meatballs"},
    3:{meal:"Beef stew & crusty bread"},
    4:{meal:"Salmon rice bowls"},
    5:{meal:"Turkey tacos"},
    6:{meal:"Leftover stew", tag:"left", note:"From 1/3 beef stew"},
    7:{meal:"Sausage & broccoli orecchiette"},
    8:{meal:"Chimichurri chicken wings & crispy potatoes", note:"Air fryer", link:"https://www.tiktok.com/t/ZPFDvvSxs/", source:"TikTok (dishesandbeats)"},
    9:{noshop:true, note:"Open night"},
    10:{meal:"French onion braised chuck roast, creamy mashed potatoes & asparagus", link:"https://kwaddss.substack.com/p/french-onion-braised-chuck-roast", source:"Kwaddss Kitchen", steps:[
      "12:45 · Slowly cook 5 sliced onions in the butter with a little salt, about an hour, until deep golden. Splash in water if they stick.",
      "1:45 · Set the onions aside and refrigerate about a third for Tuesday. Heat the oven to 325°F. Season the roast and brown it well in the oil.",
      "2:00 · Lower the heat. Return the remaining onions, then cook the garlic and flour briefly. Add the broth, Worcestershire, Dijon, thyme and bay.",
      "2:15 · Nestle in the roast, bring to a simmer, cover and move to the oven.",
      "5:15 · Cut the beef into chunks and cook 30 minutes more, uncovered. Boil the potatoes.",
      "5:45 · Discard the bay and thyme stems and skim the fat. Set aside beef and broth for Tuesday. Top the rest with Gruyère and broil 2–4 minutes. Mash the potatoes and roast or steam the asparagus.",
      "6:00 · Spoon over the mash with the onion gravy and parsley."
    ]},
    11:{meal:"Tortellini tomato soup"},
    12:{meal:"French dips", tag:"left", note:"Uses 1/10 roast, broth and extra caramelized onions"},
    13:{meal:"Beef & broccoli stir-fry"},
    14:{meal:"Sheet-pan gnocchi & veggies"},
    15:{noshop:true, note:"Open night"},
    16:{meal:"Nashville hot chicken Caesar sandwiches", link:"https://www.tiktok.com/t/ZPFfQy1by/", source:"TikTok (iramsfoodstory)"},
    17:{meal:"Turkey chili & cornbread"},
    18:{meal:"Greek chicken bowls"},
    19:{meal:"Chili baked potatoes", tag:"left", note:"Uses 1/17 chili"},
    20:{meal:"Shrimp scampi"},
    21:{meal:"Pork chops, apples & green beans"},
    22:{meal:"Steak frites", note:"Moved from 1/23"},
    23:{noshop:true, note:"Dinner out: Bastille, 7 PM"},
    24:{meal:"Baked ziti & salad"},
    25:{meal:"Miso cod & bok choy"},
    26:{meal:"Leftover ziti", tag:"left", note:"From 1/24 baked ziti"},
    27:{meal:"Coconut chickpea curry"},
    28:{meal:"Egg roll bowls"},
    29:{noshop:true, note:"Open night"},
    30:{meal:"Chicken parm"},
    31:{meal:"Pulled pork sandwiches"}
  },
  dayIngr:{
    1:[...ing(M,["Pork loin roast","2 lbs"]),...ing(S,["Sauerkraut","1 jar"]),...ing(P,["Apples","1"],["Yellow onions","1"],["Potatoes","2 lbs"]),...ing(D,["Butter","4 tbsp"])],
    2:[...ing(M,["Ground beef","1 lb"]),...ing(S,["Spaghetti","12 oz"],["Marinara sauce","1 jar"],["Italian breadcrumbs","0.5 cup"]),...ing(D,["Eggs","1"],["Parmesan cheese","4 oz"]),...ing(P,["Garlic","2 cloves"])],
    3:[...ing(M,["Beef stew meat","2 lbs"]),...ing(P,["Potatoes","1.5 lbs"],["Carrots","4"],["Celery","2 stalks"],["Yellow onions","1"],["Garlic","3 cloves"]),...ing(S,["Beef broth","4 cups"],["Tomato paste","2 tbsp"]),...ing(B,["Crusty bread","1 loaf"])],
    4:[...ing(M,["Salmon fillets","1 lb"]),...ing(S,["Rice, dry","1 cup"],["Soy sauce","3 tbsp"],["Sriracha","to taste"]),...ing(P,["Cucumbers","1"],["Avocados","1"],["Green onions","1 bunch"]),...ing(D,["Mayonnaise","3 tbsp"])],
    5:[...ing(M,["Ground turkey","1 lb"]),...ing(S,["Taco seasoning","1 packet"],["Salsa","1 jar"]),...ing(B,["Small tortillas","8"]),...ing(P,["Romaine lettuce","1 head"],["Limes","1"]),...ing(D,["Shredded Mexican cheese blend","1 bag"])],
    7:[...ing(M,["Italian sausage","1 lb"]),...ing(S,["Orecchiette","12 oz"],["Red pepper flakes","pinch"]),...ing(P,["Broccoli","2 heads"],["Garlic","4 cloves"]),...ing(D,["Parmesan cheese","2 oz"])],
    8:[...ing(M,["Chicken wings","2 lbs"]),...ing(P,["Fresh parsley","1 bunch"],["Garlic","4 cloves"],["Red chilli","1"],["Lemons","1"],["Potatoes","1.5 lbs"]),...ing(S,["Red pepper flakes","1 tsp"],["Dried oregano","1 tbsp"],["Red wine vinegar","2 tbsp"],["Extra virgin olive oil","50-75 ml"])],
    10:[...ing(M,["Beef chuck roast","3 lbs"]),...ing(P,["Yellow onions","5"],["Garlic","4 cloves"],["Fresh thyme","1 bunch"],["Fresh parsley","1 bunch"],["Potatoes","2.5 lbs"],["Asparagus","1 bunch"]),...ing(D,["Butter","6 tbsp"],["Gruyère","3 oz"],["Heavy cream","0.5 cup"]),...ing(S,["Beef broth","2.5 cups"],["Olive oil","2 tbsp"],["All-purpose flour","1 tbsp"],["Worcestershire sauce","1 tbsp"],["Dijon mustard","1 tbsp"],["Bay leaves","1"])],
    11:[...ing(D,["Cheese tortellini","20 oz"],["Heavy cream","0.5 cup"],["Parmesan cheese","2 oz"]),...ing(S,["Crushed tomatoes","1 can"],["Chicken broth","4 cups"]),...ing(P,["Spinach","5 oz"],["Yellow onions","1"],["Garlic","3 cloves"])],
    12:[...ing(B,["Hoagie rolls","4"]),...ing(D,["Provolone slices","8"]),...ing(S,["Beef broth","2 cups"])],
    13:[...ing(M,["Flank steak","1 lb"]),...ing(P,["Broccoli","2 heads"],["Fresh ginger","1 small piece"],["Garlic","3 cloves"]),...ing(S,["Soy sauce","5 tbsp"],["Cornstarch","2 tbsp"],["Brown sugar","2 tbsp"],["Rice, dry","1 cup"])],
    14:[...ing(S,["Shelf-stable gnocchi","1 lb"]),...ing(P,["Bell peppers","2"],["Cherry tomatoes","1 pint"],["Red onions","1"],["Zucchini","1"]),...ing(D,["Parmesan cheese","2 oz"])],
    16:[...ing(M,["Chicken breast","2 lbs"]),...ing(B,["Brioche buns","6"]),...ing(P,["Romaine lettuce","1 head"],["Lemons","1"],["Garlic","1 clove"]),...ing(D,["Buttermilk","2 cups"],["Eggs","2"],["Mayonnaise","0.5 cup"],["Parmesan cheese","3 oz"]),...ing(S,["Frying oil","1 large bottle"],["All-purpose flour","2 cups"],["Cornstarch","0.5 cup"],["Baking powder","1 tsp"],["Cayenne pepper","1 tbsp"],["Brown sugar","2 tbsp"],["Smoked paprika","1 tbsp"],["Garlic powder","1 tbsp"],["Onion powder","1 tbsp"],["Black pepper","1.5 tsp"],["Dijon mustard","1 tsp"],["Worcestershire sauce","1 tsp"],["Dill pickle slices","1 jar"])],
    17:[...ing(M,["Ground turkey","2 lbs"]),...ing(S,["Kidney beans","2 cans"],["Crushed tomatoes","1 can"],["Chili powder","3 tbsp"],["Cornbread mix","1 box"]),...ing(P,["Yellow onions","1"],["Bell peppers","1"],["Garlic","3 cloves"]),...ing(D,["Eggs","1"],["Milk","0.5 cup"])],
    18:[...ing(M,["Chicken breast","1.5 lbs"]),...ing(P,["Cucumbers","1"],["Cherry tomatoes","1 pint"],["Red onions","1"],["Lemons","1"]),...ing(D,["Feta cheese","4 oz"],["Tzatziki","1 tub"]),...ing(S,["Rice, dry","1 cup"],["Kalamata olives","1 jar"],["Dried oregano","1 tbsp"])],
    19:[...ing(P,["Russet potatoes","4"],["Green onions","1 bunch"]),...ing(D,["Sour cream","8 oz"],["Shredded cheddar","1 bag"])],
    20:[...ing(M,["Large shrimp, peeled & deveined","1 lb"]),...ing(S,["Linguine","12 oz"],["Dry white wine","0.5 cup"],["Red pepper flakes","pinch"]),...ing(P,["Garlic","5 cloves"],["Lemons","1"],["Fresh parsley","1 bunch"]),...ing(D,["Butter","4 tbsp"])],
    21:[...ing(M,["Bone-in pork chops","4"]),...ing(P,["Apples","2"],["Yellow onions","1"],["Green beans","1 lb"]),...ing(D,["Butter","2 tbsp"])],
    22:[...ing(M,["Strip steaks","2"]),...ing(P,["Russet potatoes","3"],["Garlic","2 cloves"]),...ing(D,["Butter","3 tbsp"])],
    24:[...ing(M,["Italian sausage","1 lb"]),...ing(S,["Ziti","1 lb"],["Marinara sauce","2 jars"]),...ing(D,["Ricotta","15 oz"],["Mozzarella, shredded","3 cups"],["Parmesan cheese","2 oz"]),...ing(P,["Romaine lettuce","1 head"])],
    25:[...ing(M,["Cod fillets","1 lb"]),...ing(P,["Bok choy","4"],["Fresh ginger","1 small piece"]),...ing(D,["White miso","3 tbsp"]),...ing(S,["Rice, dry","1 cup"],["Soy sauce","1 tbsp"],["Honey","1 tbsp"])],
    27:[...ing(S,["Chickpeas","2 cans"],["Coconut milk","1 can"],["Curry powder","2 tbsp"],["Crushed tomatoes","1 can"],["Rice, dry","1 cup"]),...ing(P,["Yellow onions","1"],["Garlic","3 cloves"],["Fresh ginger","1 small piece"],["Spinach","5 oz"])],
    28:[...ing(M,["Ground pork","1 lb"]),...ing(P,["Coleslaw mix","1 bag"],["Green onions","1 bunch"],["Garlic","3 cloves"]),...ing(S,["Soy sauce","3 tbsp"],["Sesame oil","1 tbsp"])],
    30:[...ing(M,["Chicken breast","1.5 lbs"]),...ing(S,["Marinara sauce","1 jar"],["Italian breadcrumbs","1 cup"],["Spaghetti","8 oz"]),...ing(D,["Eggs","2"],["Mozzarella, shredded","1 cup"],["Parmesan cheese","2 oz"])],
    31:[...ing(M,["Pork shoulder","3 lbs"]),...ing(S,["BBQ sauce","1 bottle"],["Apple cider vinegar","2 tbsp"]),...ing(B,["Burger buns","6"]),...ing(P,["Coleslaw mix","1 bag"],["Yellow onions","1"])]
  },
  weeks:[[1,2],[3,9],[10,16],[17,23],[24,30],[31,31]].map(([a,b],n)=>({
    label:`Week ${n+1}`, range:a===b?`Jan ${a}`:`Jan ${a} – Jan ${b}`,
    days:Array.from({length:b-a+1},(_,k)=>a+k)
  }))
};
