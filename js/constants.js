"use strict";

// Logical resolution (canvas is scaled to fit the window via CSS).
const VIEW_W = 1280;
const VIEW_H = 720;

// World geometry
const TILE = 40;                 // size of one grid cell in pixels
const GROUND_H = 120;            // height of the ground strip
const GROUND_Y = VIEW_H - GROUND_H; // y of the top surface of the ground (player floor)
const CEIL_Y = 80;               // y of the ceiling surface (used in ship / gravity modes)

// Where the player sits horizontally on screen (world is scrolled past it)
const PLAYER_SCREEN_X = 320;
const PLAYER_SIZE = TILE;        // player is one tile big

// Physics (units are pixels / second)
const GRAVITY = 2600;            // cube gravity
const JUMP_V = 980;              // cube jump impulse
const PAD_V = 1320;              // yellow pad launch
const ORB_V = 1000;             // ring launch
const MAX_FALL = 1700;           // terminal velocity (cube)

const SHIP_GRAV = 1500;          // gravity while in ship mode
const SHIP_THRUST = 3000;        // upward acceleration while holding in ship mode
const SHIP_MAX_V = 720;          // max vertical speed in ship mode

const CUBE_ROT_SPEED = Math.PI * 2.4; // radians / second of spin while airborne

// Fixed-timestep simulation
const DT = 1 / 120;              // physics step
const MAX_FRAME = 0.05;          // clamp huge frame gaps (tab switches)

// Object type ids used by level data + renderer
const T = {
  BLOCK: "block",
  SPIKE: "spike",         // points up, sits on a floor
  SPIKE_DOWN: "spikeDown",// points down, hangs from a ceiling/block
  PAD: "pad",             // yellow jump pad (auto launch on touch)
  ORB: "orb",             // yellow ring (launch on jump press while overlapping)
  PORTAL_CUBE: "portalCube",
  PORTAL_SHIP: "portalShip",
  PORTAL_GRAV: "portalGrav",
  SPEED: "speed",         // changes scroll speed
  END: "end",             // finish line
};

const MODE = { CUBE: "cube", SHIP: "ship" };

// localStorage key for best progress
const SAVE_KEY = "gd_clone_best_v1";
