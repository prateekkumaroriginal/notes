/* The words in each page's info panel, keyed by scene number. Every row is something the scene's code does. */
const INFO={
1:{about:'A warm windowsill with a cat, looking out on a city street in the rain.',
 parts:[
  ['Things to do',[
   ['Move over the glass','A finger wipes the fog, drops run down and the street gets sharper'],
   ['Drag on the glass','Wipes a wider path'],
   ['Press and hold still','Your breath fogs a growing patch'],
   ['Click the glass','A knock; drops nearby start to run'],
   ['Click the upper glass','Lightning strikes outside'],
   ['Click the string lights','Turns them off or on'],
   ['Brush the string lights','The bulbs swing'],
   ['Click the bottom rail','Opens the window; it closes by itself after 16 seconds'],
   ['Click the mug','A clink and a puff of steam'],
   ['Click the plant','The leaves rustle and a few drops fall']]],
  ['The cat',[
   ['Click the cat','It meows and flicks its ears'],
   ['Stroke the cat','It purrs while the pointer moves over it'],
   ['Move over the glass','The cat watches the pointer'],
   ['Rest beside the cat','Hold the pointer still on the glass there and it paws at it'],
   ['Left alone','It bats at running drops and watches passing trains']]],
  ['The candle',[
   ['Click the candle','Puts it out with a wisp of smoke, or lights it again'],
   ['Move past it','The flame leans'],
   ['Sweep past very fast','Blows it out'],
   ['Open window','The wind bends the flame and may blow it out']]],
  ['Happens by itself',[
   ['Lightning','Every 18 to 40 seconds, with thunder just after'],
   ['Train','Crosses the bridge 14 to 30 seconds after the last one'],
   ['Traffic lights','Change about every 17 seconds; the cars stop and go'],
   ['People','Walk by under umbrellas'],
   ['Moth','Circles the lit candle at night, and the cat watches it'],
   ['Fog','Slowly creeps back over the places you wiped']]],
  ['Time of day',[
   ['Day','Grey and rainy'],
   ['Dawn and dusk','An orange glow low in the sky'],
   ['Night','Street lamps, signs, bulbs and the candle look brighter']]]
 ]},
2:{about:'An ink painting on paper, where a dragon chases a pearl.',
 parts:[
  ['Things to do',[
   ['Move the pointer','You hold the pearl; the dragon chases and circles it'],
   ['Move far away','The dragon flies faster to catch up'],
   ['Drag','Paints with ink'],
   ['Press and hold still','Ink wells out and spreads'],
   ['Click','Ink bursts, three plum branches grow, and the dragon roars'],
   ['Sweep through petals','They scatter'],
   ['Sweep past the boat','It gets pushed along']]],
  ['Happens by itself',[
   ['Plum branches','Yours bloom, then dissolve after about 30 seconds; up to 18 stay'],
   ['Cranes','Flocks of 2 to 4 fly by and rise when the dragon is near'],
   ['Fisherman','Drifts on the water with a rod and a lantern'],
   ['Petals','Fall all the time; the passing dragon stirs them'],
   ['Ink clouds','Soft ones appear now and then'],
   ['Pointer away','The pearl wanders alone and the dragon follows it']]],
  ['Time of day',[
   ['Day','Cream paper, black ink and a red sun that crosses the sky'],
   ['Night','Dark blue paper, gold ink, a pale moon and stars'],
   ['Boat lantern','Glows at night']]]
 ]},
3:{about:'City rooftops where six cats play, nap and jump between the roofs.',
 parts:[
  ['Things to do',[
   ['Move the pointer','It is a red laser dot; the cats chase and leap at it'],
   ['Stay out of reach','They sit, watch and sometimes meow'],
   ['Approach a sleeping cat','It wakes when the dot is very close'],
   ['Click a cat','Hearts and a meow; each cat has its own voice'],
   ['Click anywhere else','Drops three fish, up to 15 at a time'],
   ['Drag fast, let go','Throws a ball of yarn that trails a thread'],
   ['Sweep the laundry','It swings on the line'],
   ['Sweep the air','Pushes floating seeds by day and fireflies by night']]],
  ['Good to know',[
   ['Fish or laser','The cats prefer fish, and a fish nearby wakes a sleeper'],
   ['Fish bones','They eat the fish to the bones, then show hearts'],
   ['Yarn','Up to 4 balls, 40 seconds each; the cats bat them around']]],
  ['Happens by itself',[
   ['The cats','Wander, run, groom, nap and jump from roof to roof'],
   ['Train','Crosses the city again and again'],
   ['Hot air balloon','Drifts slowly across the sky, its burner glowing on and off'],
   ['Fireworks','After dark, about every 6 seconds'],
   ['Fish sign','The neon flickers, and it is brighter at night']]],
  ['Who lives here',[
   ['Six cats','Orange tabby, black, calico, grey tabby, dark-faced cream, and black and white']]],
  ['Time of day',[
   ['Dawn','Pink sky'],
   ['Day','Blue sky'],
   ['Dusk','Orange sky, around 18:00'],
   ['Night','Stars, a crescent moon and lit windows']]]
 ]},
4:{about:'A tiny living planet with towns, trains, ships and its own weather.',
 parts:[
  ['Things to do',[
   ['Move the pointer','Pushes the clouds along'],
   ['Drag','Turns the planet; it keeps spinning a little after you let go'],
   ['Click a cloud','A storm with rain and lightning, then a rainbow'],
   ['Click deep sea','A whale leaps'],
   ['Click shallow water','A splash'],
   ['Click a high mountain','It erupts with lava; so does the volcano'],
   ['Click a town','Fireworks'],
   ['Click a pole','Northern lights and a puff of snow'],
   ['Click desert','A dust devil spins for about 7 seconds'],
   ['Click forest','Birds fly up and new trees grow'],
   ['Click open land','A balloon lifts off and animals nearby run'],
   ['Click empty space','A shooting star']]],
  ['Press and hold still',[
   ['On land','The ground rises into a mountain, up to a limit'],
   ['On the sea','The water whirls and throws up spray'],
   ['On empty space','A comet flies past for about 9 seconds and lifts the sea'],
   ['Buildings','Houses on ground you raise may disappear']]],
  ['Happens by itself',[
   ['Small events','Every 5 to 9 seconds: a whale, storm, eruption, birds and more'],
   ['Volcano','Always smokes'],
   ['Turning','The planet turns slowly when you leave it alone']]],
  ['Who lives here',[
   ['Towns','Up to 11, joined by roads with up to 70 cars'],
   ['Steam train','Pulls 7 coaches round a line with bridges and tunnels'],
   ['On the sea','10 cargo ships and 6 sailboats'],
   ['In the air','4 planes with trails, and balloons'],
   ['Animals','Up to 9 herds of 12'],
   ['Coast and hills','Up to 5 lighthouses and 22 wind turbines'],
   ['Moons','Two circle the planet']]],
  ['Time of day',[
   ['Noon','The sunny side faces you'],
   ['Midnight','The dark side faces you, with northern lights at the poles'],
   ['On the dark side','Town windows, roads and lighthouse beams glow']]]
 ]},
5:{about:'An old forest with a stream, lit by the paper lantern you carry.',
 parts:[
  ['Things to do',[
   ['Move the pointer','Carries the lantern; it swings, and shadows move with it'],
   ['Press and hold still','The lantern dims, mushrooms glow and all the spirits come out'],
   ['Keep holding','After about 2 seconds a great glowing stag walks through'],
   ['Hold light near mushrooms','They light up one after another, each with a note'],
   ['Click mushrooms','Lights them the same way'],
   ['Click water','Sets a floating candle on the stream, up to 8'],
   ['Click high up','A sky lantern rises from yours, up to 6 at once'],
   ['Click the ground','Leaves scatter from the lantern'],
   ['Click a big tree','A knock; leaves fall and spirits hiding close by peek out'],
   ['Click the stone lantern','Lights it or puts it out'],
   ['Click the owl','It hoots, blinks and drops a few leaves'],
   ['Click a spirit','It tilts its head and rattles, and its neighbours answer'],
   ['Dip to the stream','Moving the lantern low over the water makes ripples']]],
  ['Who lives here',[
   ['Tree spirits','14 of them; slow light draws them out, quick moves scare them'],
   ['Owl','Turns its head to follow your lantern'],
   ['Deer','Walks and stops far back; it bolts if you swing past fast'],
   ['Great stag','At night it also comes by itself, every 80 to 130 seconds'],
   ['Moths','7 circle the lantern at night'],
   ['Fireflies','70 at night; they slowly start to blink together']]],
  ['Happens by itself',[
   ['Gust of wind','Every 22 to 40 seconds, bringing down leaves'],
   ['Owl call','Every 16 to 30 seconds at night'],
   ['Mushrooms','A patch lights up every 18 to 34 seconds at night'],
   ['Floating candles','A new one drifts down every 14 to 26 seconds at night'],
   ['Pointer away','The lantern wanders alone; at night sky lanterns rise by the gate']]],
  ['Time of day',[
   ['Day','Sunbeams through the mist; the owl dozes unless your lantern is close'],
   ['Morning and evening','Warm low light, with the thickest mist near 7:00 and 19:00'],
   ['Night','Blue moonlight; eyes shine back at your lantern']]]
 ]},
6:{about:'A mountain lake where red deer graze, big cats hunt and the slopes let go.',
 parts:[
  ['Things to do',[
   ['Click a snowy slope','A slab cracks, breaks up and runs down as an avalanche'],
   ['Click the water','A splash; trout scatter, and deer close by run off'],
   ['Click a deer','The whole herd bolts'],
   ['Click the grass','The deer raise their heads'],
   ['Click the forest','Birds burst out of the trees'],
   ['Click the sky by day','Seven geese fly over'],
   ['Click the sky at night','A shooting star'],
   ['Hold on grass or forest','A tiger or a lion comes out to hunt'],
   ['Hold on water or sky','Mist gathers over the lake; a held slope does the same'],
   ['Move over the water','Leaves a wake'],
   ['Rest over the water','Trout come and circle the pointer'],
   ['Sweep past the deer','They look up; sweep fast and they run'],
   ['Move over the reeds','They bend aside']]],
  ['Avalanche',[
   ['Release','A jagged crack runs along the slope and the slab breaks into blocks'],
   ['Flow','Blocks follow the real gullies and stir up a growing powder cloud'],
   ['Below','Birds flush, deer look up and wind ruffles the lake'],
   ['After','Rubble stays for about a minute; the scar fades slowly']]],
  ['Who lives here',[
   ['Red deer','A stag, two hinds and a calf; they graze, drink, chew and look at each other'],
   ['Tiger and lion','Big cats that come one at a time, never together'],
   ['Geese','Cross in V formation by day'],
   ['Osprey','Soars by day, then dives and carries off a fish'],
   ['Barn owl','Glides past at night'],
   ['Trout','Swim near the shore and sometimes jump']]],
  ['When a cat comes',[
   ['Stalk','It creeps in low and freezes when a deer looks up'],
   ['Alarm','One raised head raises the others; they turn to face the cat'],
   ['Chase','The whole herd bolts through the shallows; the cat picks one, leaps and misses'],
   ['After','It pants, shakes off the water, drinks, roars and leaves'],
   ['The herd','Stays away until the cat has gone']]],
  ['Happens by itself',[
   ['Avalanche','First after about 26 seconds, then every 80 to 130'],
   ['Hunt','First after about 38 seconds, then every 95 to 160'],
   ['Geese or owl','Every 20 to 34 seconds'],
   ['Herd','Stays 75 to 110 seconds; a new one arrives soon after']]],
  ['Time and weather',[
   ['Early morning','Mist lies on the lake, thickest around 06:30'],
   ['Day','Sun, drifting clouds and their shadows on the slopes'],
   ['Dusk','Pink clouds and a low red sun'],
   ['Night','Moon, Milky Way and northern lights; animal eyes shine'],
   ['Wind','Rises and falls; it moves grass, reeds and water']]]
 ]},
7:{about:'A black hole with a glowing disc of gas, far out in space.',
 parts:[
  ['Things to do',[
   ['Move the pointer','Tilts the view'],
   ['Sweep over the disc','Stirs up bright streaks'],
   ['Drag','Flies you around, over or under the black hole'],
   ['Click','Throws in a star; click the disc to choose where it starts'],
   ['Press and hold still','Blue jets shoot out of both poles and fade after you let go']]],
  ['Happens by itself',[
   ['Falling star','The first within 10 seconds, then one every 22 to 34 seconds'],
   ['A star is swallowed','It stretches into a streak, then a flash and a short jet'],
   ['Planet','A striped planet circles the black hole'],
   ['The view','Slowly circles all the time'],
   ['Bent light','The Milky Way behind looks warped around the hole']]],
  ['Time of day',[
   ['Around 1:00','The disc is orange-red'],
   ['Around 13:00','The disc is white-blue']]]
 ]},
8:{about:'A coral reef full of fish, with open water behind it.',
 parts:[
  ['Things to do',[
   ['Move the pointer','Fish part around it; sea grass, fans and anemone arms bend'],
   ['Press sand or rock','A coral grows with a note; 6 shapes, up to 20'],
   ['Press and drag','Plants a line of corals along the reef'],
   ['Press open water','A young jellyfish appears in your hand'],
   ['Drag an animal','Carry and throw the octopus, pufferfish, turtle, jellyfish or small fish']]],
  ['Click an animal',[
   ['Octopus','A quick click: it squirts ink and jets to another spot'],
   ['Giant clam','Snaps shut for 3 to 5 seconds'],
   ['Pufferfish','Puffs up for about 5 seconds'],
   ['Turtle','Speeds off in a trail of bubbles'],
   ['Moray eel','Lunges, then hides for a few seconds'],
   ['Jellyfish','A pulse passes through all of them, with a chime'],
   ['Anemone','Clownfish hide, then the big one comes out to face you'],
   ['Blue-spotted ray','Hides under the sand; bursts out and settles somewhere else'],
   ['Shark','Darts away']]],
  ['Move near them',[
   ['Garden eels','Sink into the sand'],
   ['Tube worms','Snap shut and open again after a few seconds'],
   ['Moray eel','Come slowly and it leans out; come fast and it lunges'],
   ['Clownfish','Come slowly and the big one meets you; come fast and all hide'],
   ['Octopus','Rest near it and it shows its colour and waves its arms']]],
  ['Happens by itself',[
   ['Manta ray','First after 16 seconds, then every 45 to 70 seconds'],
   ['Shark hunt','Every 38 to 55 seconds; the orange fish pack into a ball'],
   ['Turtle','Comes back 14 to 26 seconds after leaving'],
   ['Octopus','Moves to a new spot every 28 to 46 seconds'],
   ['Ray','Moves every 26 to 44 seconds'],
   ['New corals','Blue and yellow fish come to visit them'],
   ['Bubbles','Rise from the reef; big ones ripple the surface']]],
  ['Who lives here',[
   ['Small orange fish','About 330'],
   ['Blue tangs','26'],
   ['Yellow butterflyfish','14'],
   ['Clownfish','6, around the anemone'],
   ['Garden eels','46'],
   ['Jellyfish','5 to begin with'],
   ['Sharks','2'],
   ['One of each','Octopus, turtle, giant clam, pufferfish, moray eel and ray']]],
  ['Time of day',[
   ['Day','Sunbeams and moving patches of light'],
   ['Dawn and dusk','Warm, low light around 6:15 and 18:15'],
   ['Night','Dark blue; corals, jellyfish, clam and ray spots glow faintly']]]
 ]},
10:{about:'Incense smoke pouring down over black stones, in a dark room by a window.',
 parts:[
  ['Things to do',[
   ['Move the pointer','Pushes the smoke; the pointer is also a warm lamp'],
   ['Press','The lamp shines more than twice as bright'],
   ['Click','A puff of smoke and a gust that pushes smoke away']]],
  ['Smoke',[
   ['Colours','Each click is white, red, blue or violet, by chance'],
   ['The stream','Flows without end from the glowing ember at the top'],
   ['The ledges','Spread the smoke as it falls to the table']]],
  ['Happens by itself',[
   ['Ember','Glows brighter and dimmer'],
   ['Dust','Floats in the light'],
   ['Pointer away','The lamp dims and drifts around by itself']]],
  ['Time of day',[
   ['Day','Clear light from the window'],
   ['Morning and evening','Golden light, near 6:30 and 18:00'],
   ['Night','Blue moonlight, a stronger lamp and brighter lights in the background']]]
 ]},
11:{about:'A temple courtyard where a dragon made of smoke flies.',
 parts:[
  ['Things to do',[
   ['Move the pointer','The dragon follows it and circles when it is close'],
   ['Flick near its head','It dodges away'],
   ['Press and hold still','It breathes in, then breathes fire until you let go'],
   ['Sweep the smoke','Pushes smoke and sparks around'],
   ['Click the sky','Lightning strikes and leaves a glowing pearl'],
   ['Click the bell','It rings and sends waves through the smoke'],
   ['Click the incense burner','It flares up with sparks and more smoke'],
   ['Click a lantern','Turns it off or on; there are 9'],
   ['Click anywhere else','A ring of air spreads through the smoke']]],
  ['The pearl',[
   ['The chase','The dragon goes after it for up to 9 seconds'],
   ['When it catches it','A chime, then a burst of fire']]],
  ['Happens by itself',[
   ['Lightning','At night only, every 24 to 46 seconds, with thunder'],
   ['Dragon','Flies its own route when the pointer is away'],
   ['Incense burner','Always smokes and gives off sparks']]],
  ['Time of day',[
   ['Day','Sunlight, turning orange when the sun is low'],
   ['Night','Moon and stars; the lanterns look brighter']]]
 ]},
12:{about:"A sailor's study where pipe smoke turns into ships, whales and castles.",
 parts:[
  ['Things to do',[
   ['Move the pointer','A breeze; the smoke picture drifts toward it'],
   ['Sweep fast','Blows the smoke about'],
   ['Click anywhere else','Blows a smoke ring, up to 4 at once'],
   ['Click the open book','Turns to the next story'],
   ['Click the pipe','A big puff with sparks'],
   ['Click the candle','Puts it out or lights it'],
   ['Click the fireplace','The fire flares up with sparks'],
   ['Press and hold still','The pipe glows and pours out more smoke'],
   ['Keep holding','After about 1.5 seconds a storm story begins']]],
  ['Stories in the smoke',[
   ['Voyage','A sailing ship on the waves, with birds'],
   ['Whale','Leaps from the sea beside a small ship'],
   ['Horses','Three gallop over the waves'],
   ['Castle','Floats in the air while a small ship circles it'],
   ['Storm','Giant tentacles rise around the ship; only comes when you hold']]],
  ['Happens by itself',[
   ['Next story','Each lasts about 15 seconds, then turns back to smoke'],
   ['Smoke ring','One drifts through every 15 to 24 seconds'],
   ['Lightning','Flashes with thunder during the storm']]],
  ['Time of day',[
   ['Day','Daylight and the sea outside the window'],
   ['Evening','An orange sky outside'],
   ['Night','Moonlit sea; the candle and fire light the room']]]
 ]},
13:{about:'An erupting volcano above a bay with a small town, boats and a lighthouse.',
 parts:[
  ['Things to do',[
   ['Move through the smoke','Pushes the ash aside and leaves it curling; faster moves push harder'],
   ['Keep the pointer still','Nothing; the smoke rises straight up again'],
   ['Press and hold still','Pressure builds; let go and the volcano erupts'],
   ['Hold for longer','A bigger eruption; full strength takes about 4 seconds'],
   ['Click the mountain','Opens a crack that pours lava for about 9 seconds'],
   ['Click the water','A splash; the nearest boat sounds its horn and sails there'],
   ['Click the ash cloud','Lightning strikes at that spot'],
   ['Click open sky','Lightning somewhere in the ash cloud'],
   ['Click the near shore','A bell rings and the gulls scatter'],
   ['Sweep the air','Pushes the falling ash']]],
  ['In a big eruption',[
   ['Lava bombs','Fly out, bounce down the slope and splash into the sea'],
   ['Boats','Flee to the sides of the bay'],
   ['Gulls','Rise and fly wider circles'],
   ['Ash avalanche','The strongest ones often send an ash cloud down the slope']]],
  ['Happens by itself',[
   ['Eruption','First after 26 seconds, then every 28 to 55 seconds'],
   ['Great eruption','First after 70 seconds, then about every 2 to 3 minutes'],
   ['Lightning','Every 7 to 16 seconds, more often after an eruption'],
   ['Lava','Always runs from the top and cools to dark rock'],
   ['Crack near the sea','Every 70 to 110 seconds; lava makes steam in the water']]],
  ['Who lives here',[
   ['Boats','5 fishing boats wander the bay'],
   ['Gulls','16'],
   ['Town','Up to 150 houses on the near shore'],
   ['Hamlets','Small groups of houses at the foot of the mountain']]],
  ['Time of day',[
   ['Day','Blue sky and sunlit slopes'],
   ['Sunrise and sunset','Orange light and thicker haze'],
   ['Night','Moon, stars, town windows, boat lights and the lighthouse beam']]]
 ]},
14:{about:'A snowy mountain station where a steam train comes and goes.',
 parts:[
  ['Things to do',[
   ['Click the engine','Blows the whistle, and people turn to look'],
   ['Click the signal','Changes it between red and green; the train obeys'],
   ['Click a lamp','Turns it off or on; there are 7'],
   ['Click anywhere else','Kicks up snow, and people nearby look at it'],
   ['Press and hold still','Stokes the fire: dark smoke, sparks and a faster train'],
   ['Sweep the air','Pushes smoke, steam and snowflakes']]],
  ['The signal',[
   ['Train at the platform','Green sends it off at once; red keeps it longer'],
   ['Train arriving','Green lets it run through without stopping'],
   ['Train leaving','Red makes it brake and stop'],
   ['No train','Calls the next one right away']]],
  ['Happens by itself',[
   ['Trains','A new one about every minute; each waits about 17 seconds'],
   ['Leaving','The signal turns green, then the train whistles and goes'],
   ['Passengers','Walk to the doors and get on, while others get off'],
   ['People waiting','Turn their heads to follow the train; their breath shows'],
   ['Braking','Sparks fly from the wheels'],
   ['Snow','Falls all the time and whirls around the moving train']]],
  ['Small details',[
   ['Station clock','Shows the scene time'],
   ['Engine number','147, in brass on the coal car'],
   ['One lamp','The right-hand one across the tracks flickers']]],
  ['Time of day',[
   ['Day','Bright snow, with the lamps off'],
   ['Sunrise and sunset','Orange light'],
   ['Night','Moon, stars, station lamps, lit windows and a strong headlamp']]]
 ]},
15:{about:'A wind tunnel where lines of smoke show how air flows around a model.',
 parts:[
  ['Things to do',[
   ['Click the model','Swaps it for the next one'],
   ['Drag the model','Moves it; the smoke bends around it'],
   ['Drag one end','Tilts it; the car tilts only a little'],
   ['Click the air','A puff of coloured smoke'],
   ['Press and hold still','Off the model, the wind builds up until you let go'],
   ['Move through the smoke','Stirs the lines']]],
  ['Models',[
   ['Red sports car','Falls back to the floor when you let go'],
   ['Fighter jet','Stays where you leave it; its engines glow in strong wind'],
   ['Aircraft wing','Tilt it to change the flow behind it'],
   ['Golf ball','A big one, with dimples']]],
  ['Smoke',[
   ['Lines','17 thin lines, lit by a green sheet of laser light'],
   ['Strong wind','Colours show air speed, from blue for slow to red for fast'],
   ['Puffs','Pink, blue and amber, in turn']]],
  ['In the room',[
   ['Dial and chart','Show how much the model slows the air behind it'],
   ['Fan and floor belt','Run faster as the wind builds'],
   ['Control room','Two engineers behind the window']]],
  ['Time of day',[
   ['Day','The ceiling lights are bright'],
   ['Night','The room is dark and the laser stands out']]]
 ]},
16:{about:'A giant ringed planet, seen from just above its icy rings.',
 parts:[
  ['Things to do',[
   ['Move over the planet','Stirs its clouds'],
   ['Sweep the near ring','Pushes chunks of ice aside'],
   ['Drag sideways','Flies you around the ring'],
   ['Drag up or down','Raises or lowers the view'],
   ['Press and hold still','You skim fast along the ring, with a rumble'],
   ['Click the planet','Comet pieces hit it and leave dark scars'],
   ['Click a moon','It throws up ice, lava or dust'],
   ['Click the near ring','A burst of ice breaks a boulder'],
   ['Click the far ring','A small puff of ice'],
   ['Click the sky','A shooting star']]],
  ['Happens by itself',[
   ['Comet','First after 14 seconds, then every 45 to 80 seconds'],
   ['Space probe','Crosses every 38 to 70 seconds'],
   ['Lightning','Flashes on the dark side about every second'],
   ['Storms','One great red storm and four small white ones drift']]],
  ['Moons',[
   ['Icy moon','Sprays jets of ice'],
   ['Volcano moon','Has glowing spots and a plume'],
   ['Orange moon','Big and hazy'],
   ['Tiny moon','Moves in a gap in the ring and makes waves in it']]],
  ['Time of day',[
   ['Noon','The planet is fully lit'],
   ['Midnight','The sun is right behind the planet and its edge glows'],
   ['Dark side','Green and violet lights ring the poles']]]
 ]}
};
