/* Mountain lake: the close-up models. Each family is its own file, lake-1-cats.js and so on; build.py puts them in here */
/*----*/
const PARTS=[/*parts*/];let on=PARTS[0];
return{assets:PARTS.flatMap(p=>p.assets),start(a){on=PARTS.find(p=>p.assets.includes(a));on.start(a)},frame(S){on.frame(S)}};
