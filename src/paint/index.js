// src/paint: a design put on a car where it is seen. Pure: no page, no file, no car's name; the car is what kn5car.js reads. Dependency-free.
//   layout.js how the car's paint lies on it; place.js where a design is; lay.js the one path from there into the car's own pictures
'use strict';
module.exports = { ...require('./layout.js'), ...require('./place.js'), ...require('./lay.js'), ...require('./errors.js') };
