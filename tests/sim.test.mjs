import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const htmlPath = path.join(rootDir, 'index.html');

function loadSimulationExports() {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'index.html must contain an inline <script> block');
  const script = scriptMatch[1];

  // Extract pure simulation engine portion up to Section 3 (3D renderer)
  const startIdx = script.indexOf('const FLOOR_USAGES =');
  const endIdx = script.indexOf('/* =========================================================\n     3. 3D WEBGL');
  assert.ok(startIdx !== -1 && endIdx > startIdx, 'Could not locate simulation engine slice in index.html');

  const engineCode = `
    let currentLang = 'en';
    ${script.slice(startIdx, endIdx)}
    module.exports = {
      FLOOR_USAGES, ALGO_IDS, DEFAULT_AI_POLICY,
      SCHEDULE_SLOTS, getScheduleStateAt,
      buildDefaultFloorMeta, makeAllowedSetForPreset,
      ElevatorSimulation, applyZoneSchemeToConfigs, runHeadlessBenchmark, createScheduleSim
    };
  `;

  const sandbox = { module: { exports: {} }, console, Math, Set, Map, Array, Number, String, Object, JSON };
  vm.runInNewContext(engineCode, sandbox, { filename: 'elevator-sim-engine.js' });
  return sandbox.module.exports;
}

const simMod = loadSimulationExports();

test('index.html inline script parses with valid JS syntax', () => {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch);
  assert.doesNotThrow(() => new Function(scriptMatch[1]));
});

test('All 6 dispatch algorithms run deterministically and serve passengers', () => {
  const baseSim = new simMod.ElevatorSimulation({
    aboveFloors: 15, basementFloors: 3, floorHeight: 3.6,
    elevatorCount: 4, emergencyElevatorCount: 1, arrivalRatePerMin: 36
  }, 42);

  for (const algo of simMod.ALGO_IDS) {
    const m1 = simMod.runHeadlessBenchmark(baseSim.config, algo, simMod.DEFAULT_AI_POLICY, 120, 202611);
    const m2 = simMod.runHeadlessBenchmark(baseSim.config, algo, simMod.DEFAULT_AI_POLICY, 120, 202611);
    assert.equal(m1.served, m2.served, `${algo} must be deterministic`);
    assert.ok(m1.served > 20, `${algo} should serve >20 pax in 2 min (got ${m1.served})`);
    assert.ok(Number.isFinite(m1.avgWait) && m1.avgWait >= 0, `${algo} avgWait must be finite`);
    assert.ok(Number.isFinite(m1.energyPerPax) && m1.energyPerPax > 0, `${algo} energyPerPax must be >0`);
  }
});

test('End-to-end 2-leg transfer preserves cumulative wait & ride times', () => {
  const sim = new simMod.ElevatorSimulation({
    aboveFloors: 14, basementFloors: 2, floorHeight: 3.6,
    elevatorCount: 2, emergencyElevatorCount: 0, arrivalRatePerMin: 0,
    algorithm: 'LOOK'
  }, 99);
  sim.headless = true;

  // Car 0 serves low zone (B2..8F), Car 1 serves high zone (1F + 8F..14F) -> B2 to 14F requires transfer
  simMod.applyZoneSchemeToConfigs(sim.config.carConfigs, 'low_high', sim.totalFloors, sim.groundIdx);
  sim.reset(99);

  // Move car 0 away from B2 so leg-1 wait > 0
  sim.elevators[0].levelPos = sim.groundIdx + 4;
  sim.elevators[1].levelPos = sim.totalFloors - 1;

  const p = sim.spawnPassenger(0, sim.totalFloors - 1);
  assert.ok(p, 'passenger should spawn');
  assert.equal(p.finalTo, sim.totalFloors - 1, 'passenger should be routed as 2-leg transfer');

  for (let i = 0; i < 1200; i++) sim.step(0.1);
  const m = sim.getMetrics();
  assert.equal(m.served, 1, 'transfer passenger should complete trip');
  assert.equal(m.transfers, 1, 'transfer counter should record 1 transfer');
  assert.ok(m.avgWait > 5, `cumulative transfer wait should include leg 1 + leg 2 (got ${m.avgWait})`);
  assert.ok(m.avgRide > 5, `cumulative transfer ride should include leg 1 + leg 2 (got ${m.avgRide})`);
});

test('Emergency Mode evacuates 1F waiters immediately, rescues upper floors, and marks completion', () => {
  const sim = new simMod.ElevatorSimulation({
    aboveFloors: 10, basementFloors: 2, floorHeight: 3.6,
    elevatorCount: 2, emergencyElevatorCount: 1, arrivalRatePerMin: 0,
    algorithm: 'LOOK'
  }, 123);
  sim.headless = true;

  // Spawn 2 waiters already at 1F and 2 stranded on 8F
  sim.spawnPassenger(sim.groundIdx, sim.groundIdx + 5);
  sim.spawnPassenger(sim.groundIdx, sim.groundIdx + 7);
  sim.spawnPassenger(sim.groundIdx + 7, sim.groundIdx + 2);
  sim.spawnPassenger(sim.groundIdx + 7, sim.groundIdx + 1);

  assert.equal(sim.waiting.length, 4);
  sim.setEmergencyMode(true);

  // 1F waiters must be evacuated immediately, leaving only 2 stranded on 8F
  assert.equal(sim.waiting.length, 2, '1F waiting passengers must not stay stuck during emergency');
  assert.equal(sim.emergencyEvacuatedCount, 2, '1F waiters should count as evacuated');
  assert.equal(sim.emergencyDoneTime, null, 'evacuation not yet complete while upper floor passengers wait');

  for (let i = 0; i < 1500; i++) {
    sim.step(0.1);
    if (sim.emergencyDoneTime !== null) break;
  }

  assert.notEqual(sim.emergencyDoneTime, null, 'emergency evacuation should detect completion');
  assert.equal(sim.waiting.length, 0);
  assert.equal(sim.emergencyEvacuatedCount, 4, 'all 4 passengers evacuated to 1F');
});

test('Isolated / unserved floor detection ignores mechanical floors and avoids spawning on isolated floors', () => {
  const sim = new simMod.ElevatorSimulation({
    aboveFloors: 10, basementFloors: 1, floorHeight: 3.6,
    elevatorCount: 2, emergencyElevatorCount: 0, arrivalRatePerMin: 0
  }, 7);
  sim.headless = true;

  const targetLvl = sim.groundIdx + 5; // 6F
  const mechLvl = sim.groundIdx + 4;   // 5F
  sim.config.floorMeta[mechLvl].usage = 'mechanical';
  sim.config.floorMeta[mechLvl].occupants = 0;

  for (const cc of sim.config.carConfigs) {
    cc.allowedFloors.delete(targetLvl);
    cc.allowedFloors.delete(mechLvl);
  }
  sim.elevators.forEach((car, i) => { car.allowedFloors = sim.config.carConfigs[i].allowedFloors; });

  const unserved = Array.from(sim.getUnservedFloors());
  assert.deepEqual(unserved, [targetLvl], 'should flag non-mechanical unserved floor and ignore mechanical floor');

  for (let i = 0; i < 60; i++) {
    const { from, to } = sim.sampleOriginDest();
    assert.notEqual(from, targetLvl, 'sampleOriginDest should skip unserved origin');
    assert.notEqual(to, targetLvl, 'sampleOriginDest should skip unserved destination');
  }
});

test('O(1) metrics & bounded 3-min sliding window stay capped over 1,000+ served passengers', () => {
  const sim = new simMod.ElevatorSimulation({
    aboveFloors: 10, basementFloors: 1, floorHeight: 3.6,
    elevatorCount: 6, emergencyElevatorCount: 2, arrivalRatePerMin: 90,
    maxSpeed: 6.0, capacity: 20, algorithm: 'LOOK'
  }, 555);
  sim.headless = true;

  // Simulate 15 minutes at 0.2s step
  for (let i = 0; i < 4500; i++) sim.step(0.2);
  const m = sim.getMetrics();
  assert.ok(m.served >= 1000, `expected >= 1000 served pax, got ${m.served}`);
  assert.ok(sim.recentCompleted.length <= 600, `recentCompleted must stay bounded (<=600), got ${sim.recentCompleted.length}`);
  assert.ok(m.avgWait > 0 && Number.isFinite(m.recentAvgWait));
});

test('runHeadlessBenchmark supports optional zoneScheme evaluation', () => {
  const baseSim = new simMod.ElevatorSimulation({
    aboveFloors: 20, basementFloors: 3, floorHeight: 3.6,
    elevatorCount: 4, emergencyElevatorCount: 1, arrivalRatePerMin: 42
  }, 11);
  const mKeep = simMod.runHeadlessBenchmark(baseSim.config, 'EXAONE_AI', simMod.DEFAULT_AI_POLICY, 90, 777, 'keep');
  const mSplit = simMod.runHeadlessBenchmark(baseSim.config, 'EXAONE_AI', simMod.DEFAULT_AI_POLICY, 90, 777, 'low_high');
  assert.ok(mKeep.served > 10 && mSplit.served > 10);
});

test('Full elevators never deadlock opening/closing doors repeatedly under heavy crowd overflow', () => {
  for (const algo of simMod.ALGO_IDS) {
    const sim = new simMod.ElevatorSimulation({
      aboveFloors: 10, basementFloors: 4, floorHeight: 3.6,
      elevatorCount: 3, emergencyElevatorCount: 1, capacity: 6,
      arrivalRatePerMin: 0, algorithm: algo
    }, 321);
    sim.headless = true;

    // Spawn 48 overflow passengers across B4..1F (8x single-car capacity)
    let spawned = 0;
    for (let lvl = 0; lvl <= sim.groundIdx; lvl++) {
      for (let k = 0; k < 10; k++) {
        const dest = sim.groundIdx + 1 + (k % (sim.config.aboveFloors - 1));
        if (sim.spawnPassenger(lvl, dest)) spawned++;
      }
    }

    // Track consecutive same-floor door openings without moving
    const sameFloorOpens = new Array(sim.elevators.length).fill(0);
    const lastOpenFloor = new Array(sim.elevators.length).fill(-999);
    const prevStates = sim.elevators.map(c => c.state);

    for (let step = 0; step < 3000; step++) {
      sim.step(0.1);
      sim.elevators.forEach((car, i) => {
        if (prevStates[i] !== 'OPENING' && car.state === 'OPENING') {
          const fl = Math.round(car.levelPos);
          if (fl === lastOpenFloor[i] && car.passengers.length >= sim.config.capacity) {
            sameFloorOpens[i]++;
          } else {
            sameFloorOpens[i] = 0;
            lastOpenFloor[i] = fl;
          }
          assert.equal(sameFloorOpens[i], 0, `${algo}: car ${car.name} reopened doors while FULL at floor ${fl}`);
        }
        prevStates[i] = car.state;
      });
      if (sim.completedCount === spawned) break;
    }

    assert.equal(sim.completedCount, spawned, `${algo}: all ${spawned} overflow passengers must be served (got ${sim.completedCount})`);
    assert.equal(sim.waiting.length, 0, `${algo}: no passengers should remain stuck waiting`);
  }
});

test('getFloorAvgWaits tracks both boarded and live waiting passengers per floor', () => {
  const sim = new simMod.ElevatorSimulation({
    aboveFloors: 8, basementFloors: 1, floorHeight: 3.6,
    elevatorCount: 2, emergencyElevatorCount: 0, arrivalRatePerMin: 0
  }, 55);
  sim.headless = true;
  const f1 = sim.groundIdx;
  const f5 = sim.groundIdx + 4;
  sim.elevators[0].levelPos = f5;
  sim.elevators[1].levelPos = f5;

  // Before any passengers, all floors report null avgWait
  const before = sim.getFloorAvgWaits();
  assert.equal(before[f1].avgWait, null);

  // Spawn at 1F -> 5F and advance 30s
  sim.spawnPassenger(f1, f5);
  for (let i = 0; i < 300; i++) sim.step(0.1);
  const after = sim.getFloorAvgWaits();
  assert.ok(after[f1].samples >= 1 && after[f1].avgWait > 0, `1F avgWait should be >0 (got ${after[f1].avgWait})`);
  assert.equal(after[f5].avgWait, null, 'unused floor should remain null');
});

test('Separate hall button system isolates passenger calls from emergency cars until EM button is pressed', () => {
  const sim = new simMod.ElevatorSimulation({
    aboveFloors: 10, basementFloors: 1, floorHeight: 3.6,
    elevatorCount: 2, emergencyElevatorCount: 1,
    emergencyNormalMode: 'separate', emergencyCallRatio: 0,
    arrivalRatePerMin: 0, algorithm: 'LOOK'
  }, 77);
  sim.headless = true;

  const emCar = sim.elevators.find(c => c.isEmergency);
  const f1 = sim.groundIdx;
  const f8 = sim.groundIdx + 7;

  // 1. Spawn 10 regular passenger calls -> EM1 must NOT be assigned or move
  for (let i = 0; i < 10; i++) {
    const p = sim.spawnPassenger(f1, f8, false, null, 'passenger');
    assert.notEqual(p.assignedCar, emCar.id, 'passenger button must not dispatch emergency car in separate mode');
  }
  for (let i = 0; i < 600; i++) sim.step(0.1);
  assert.equal(sim.completedCount, 10, 'passenger cars should serve all 10 passenger calls');
  assert.equal(emCar.travelMeters, 0, 'EM1 must not move when only passenger buttons are pressed');

  // 2. Press separate Emergency Hall Button -> ONLY EM1 responds and completes trip
  const emPax = sim.spawnPassenger(f8, f1, false, null, 'emergency_hall');
  assert.equal(emPax.assignedCar, emCar.id, 'EM separate button must dispatch EM1');
  for (let i = 0; i < 400; i++) sim.step(0.1);
  assert.equal(sim.completedCount, 11, 'EM1 must complete the separate-button trip');
  assert.ok(emCar.travelMeters > 20, 'EM1 should have traveled to serve separate-button call');

  // 3. Switch to 'assist' (Call With Passengers) -> EM1 can now be called together with passenger calls
  const emTravelBeforeAssist = emCar.travelMeters;
  sim.config.emergencyNormalMode = 'assist';
  // Move passenger cars far away (top floor) and put EM1 right at 1F so EM1 wins passenger call dispatch
  sim.elevators.forEach(c => {
    if (!c.isEmergency) { c.levelPos = f8; c.dir = 1; c.state = 'MOVING'; }
    else { c.levelPos = f1; c.dir = 0; c.state = 'IDLE'; }
  });
  const sharedPax = sim.spawnPassenger(f1, f8, false, null, 'passenger');
  assert.equal(sharedPax.assignedCar, emCar.id, 'assist mode should allow EM1 to be dispatched for passenger hall calls');
  for (let i = 0; i < 400; i++) sim.step(0.1);
  assert.equal(sim.completedCount, 12, 'shared passenger call must complete in assist mode');
  assert.ok(emCar.travelMeters > emTravelBeforeAssist + 10, 'EM1 should travel to serve passenger call when assist mode is enabled');

  // 4. Default config (separate mode + default 15% EM separate-button usage) -> EM1 naturally serves passengers
  const defSim = new simMod.ElevatorSimulation({ arrivalRatePerMin: 48 }, 2026);
  defSim.headless = true;
  assert.equal(defSim.config.emergencyNormalMode, 'separate');
  assert.equal(defSim.config.emergencyCallRatio, 15);
  for (let i = 0; i < 1200; i++) defSim.step(0.1);
  const defEm = defSim.elevators.find(c => c.isEmergency);
  assert.ok(defEm.servedCount > 0 && defEm.travelMeters > 30, 'default separate-button usage should naturally dispatch EM1 for passengers pressing the EM button');
});

test('Rooftop Lounge floor (RF) is enabled by default, generates lounge traffic, is served by elevators, and can be toggled off', () => {
  const sim = new simMod.ElevatorSimulation({
    aboveFloors: 10, basementFloors: 2, floorHeight: 3.6,
    elevatorCount: 3, emergencyElevatorCount: 1,
    trafficPattern: 'lunch', arrivalRatePerMin: 0
  }, 404);
  sim.headless = true;

  // Default includes RF on top of 1F..10F + B2..B1 = 13 total floors
  assert.equal(sim.config.includeRooftop, true);
  assert.equal(sim.totalFloors, 13);
  const rfLvl = sim.totalFloors - 1;
  assert.equal(sim.formatFloor(rfLvl), 'RF');
  assert.equal(sim.formatFloor(rfLvl - 1), '10F');
  assert.equal(sim.config.floorMeta[rfLvl].usage, 'rooftop');
  assert.ok(sim.config.floorMeta[rfLvl].occupants > 0);

  // Lunch pattern should naturally generate trips involving RF (rooftop lounge)
  let rfTrips = 0;
  for (let i = 0; i < 200; i++) {
    const { from, to } = sim.sampleOriginDest();
    if (from === rfLvl || to === rfLvl) rfTrips++;
  }
  assert.ok(rfTrips >= 5, `expected lunch traffic to visit RF rooftop lounge, got ${rfTrips}/200`);

  // Passenger riding to RF completes trip cleanly
  const p = sim.spawnPassenger(sim.groundIdx, rfLvl);
  assert.ok(p && p.assignedCar !== null, 'RF trip must be assigned to an elevator');
  for (let i = 0; i < 500; i++) sim.step(0.1);
  assert.equal(sim.completedCount, 1, 'passenger riding to RF must complete trip');

  // Toggling includeRooftop off removes RF cleanly
  const noRoofSim = new simMod.ElevatorSimulation({ aboveFloors: 10, basementFloors: 2, includeRooftop: false }, 404);
  assert.equal(noRoofSim.totalFloors, 12);
  assert.equal(noRoofSim.formatFloor(noRoofSim.totalFloors - 1), '10F');
});

test('Auto-Schedule scales traffic realistically to building occupants (including 193-occ small building) and compiles 24h statistics', () => {
  // 1. Verify time-of-day & weekend schedule transitions (Day 1 starts at 07:00 Mon)
  const sMorning = simMod.getScheduleStateAt(0, 'office', 845);            // D1 Mon 07:00
  const sMorningPeak = simMod.getScheduleStateAt(1.25 * 3600, 'office', 845); // D1 Mon 08:15
  const sLunch = simMod.getScheduleStateAt(4.5 * 3600, 'office', 845);     // D1 Mon 11:30
  const sEvening = simMod.getScheduleStateAt(10.5 * 3600, 'office', 845);  // D1 Mon 17:30
  const sNight = simMod.getScheduleStateAt(16 * 3600, 'office', 845);      // D1 Mon 23:00
  const sSat = simMod.getScheduleStateAt(5 * 86400 + 1.25 * 3600, 'office', 845); // D6 Sat 08:15
  assert.equal(sMorning.slotKey, 'morning');
  assert.equal(sMorning.pattern, 'morning');
  assert.ok(sMorningPeak.ratePerMin > sMorning.ratePerMin * 2, 'bell curve peak at 08:15 must exceed 07:00 edge');
  assert.equal(sLunch.slotKey, 'lunch');
  assert.equal(sLunch.pattern, 'lunch');
  assert.equal(sEvening.slotKey, 'evening');
  assert.equal(sEvening.pattern, 'evening');
  assert.equal(sNight.slotKey, 'night');
  assert.equal(sSat.isWeekend, true);
  assert.ok(sSat.ratePerMin < sMorningPeak.ratePerMin * 0.4, 'office weekend rate must be significantly lower than weekday rush');

  // 2. Default 15F+RF/B3 (~845 occupants) 24h simulation -> ~4,430 trips/day (~5.25x occupants)
  const baseSim = new simMod.ElevatorSimulation({
    aboveFloors: 15, basementFloors: 3, includeRooftop: true,
    elevatorCount: 4, emergencyElevatorCount: 1, algorithm: 'LOOK'
  }, 42);
  const t0 = Date.now();
  const dayRunner = simMod.createScheduleSim(baseSim.config, 1, 202612);
  while (!dayRunner.scheduleDone) dayRunner.stepFast(0.25);
  const elapsedMs = Date.now() - t0;
  const rep = dayRunner.getScheduleReport();

  assert.equal(rep.days, 1);
  assert.ok(rep.totalServed > 3500 && rep.totalServed < 5500, `expected ~4,430 served pax for 845 occupants, got ${rep.totalServed}`);
  assert.ok(rep.emServed > 100, `expected EM car to serve passengers over 24h, got ${rep.emServed}`);
  assert.equal(rep.hours.length, 24);
  assert.equal(rep.slots.length, 7);
  const byKey = Object.fromEntries(rep.slots.map(s => [s.key, s]));
  assert.ok(byKey.morning.served > 600 && byKey.lunch.served > 900 && byKey.evening.served > 600, 'morning, lunch, evening slots must match occupant scale');
  assert.ok(rep.avgWait < 35, `normal 845-occ office with 4 cars should have healthy avg wait (<35s), got ${rep.avgWait.toFixed(1)}s`);
  assert.ok(rep.totalEnergyKwh > 1, '24h total energy should exceed 1 kWh');
  assert.ok(rep.topFloors.length > 0, 'topFloors should be populated');
  assert.ok(elapsedMs < 5000, `24h fast simulation should complete rapidly (took ${elapsedMs}ms)`);

  // 3. Small 193-occupant 11F+RF/B4 2-car building -> realistic ~1,000 trips/day and NO late-night wait spike!
  const smallSim = new simMod.ElevatorSimulation({
    aboveFloors: 11, basementFloors: 4, includeRooftop: true,
    elevatorCount: 2, emergencyElevatorCount: 1, algorithm: 'LOOK'
  }, 99);
  // Scale floor occupants down to 193 total
  const rawOcc = smallSim.getTotalOccupants();
  smallSim.config.floorMeta.forEach(fm => { fm.occupants = Math.round(fm.occupants * (193 / rawOcc)); });
  const smallRunner = simMod.createScheduleSim(smallSim.config, 1, 202612);
  while (!smallRunner.scheduleDone) smallRunner.stepFast(0.25);
  const smallRep = smallRunner.getScheduleReport();
  const smallByKey = Object.fromEntries(smallRep.slots.map(s => [s.key, s]));
  assert.ok(smallRep.totalServed > 700 && smallRep.totalServed < 1400, `193-occ building should have ~1,000 trips/day, got ${smallRep.totalServed}`);
  assert.ok(smallByKey.evening.avgWait < 45, `193-occ evening rush wait should be realistic (<45s), got ${smallByKey.evening.avgWait.toFixed(1)}s`);
  assert.ok(smallByKey.overtime.avgWait < 35 && smallByKey.night.avgWait < 35, `193-occ overtime/night wait must stay calm (<35s), got overtime=${smallByKey.overtime.avgWait.toFixed(1)}s night=${smallByKey.night.avgWait.toFixed(1)}s`);
});

test('Collective-selective anti-starvation serves upper floors during down-peak and attributes wait to call-origin hour', () => {
  // Part A: Heavy down-peak saturation with crowded lower floors (2F-4F) + upper floor (12F/RF) callers
  const sim = new simMod.ElevatorSimulation({
    aboveFloors: 12, basementFloors: 0, includeRooftop: true,
    elevatorCount: 2, emergencyElevatorCount: 0, capacity: 8,
    trafficPattern: 'evening', arrivalRatePerMin: 0, algorithm: 'LOOK'
  }, 314);
  // Start both cars empty at 1F
  for (const c of sim.elevators) { c.levelPos = 0; c.dir = 0; c.state = 'IDLE'; }
  const topLvl = sim.totalFloors - 1; // RF (13th level, index 12)
  // Spawn 16 down-bound passengers at 2F & 3F and 4 down-bound passengers at RF (topLvl)
  for (let i = 0; i < 8; i++) sim.spawnPassenger(1, 0); // 2F -> 1F
  for (let i = 0; i < 8; i++) sim.spawnPassenger(2, 0); // 3F -> 1F
  const topPax = [];
  for (let i = 0; i < 4; i++) topPax.push(sim.spawnPassenger(topLvl, 0)); // RF -> 1F
  // Keep refilling 2F every 12s to simulate relentless lower-floor down-peak pressure
  for (let step = 0; step < 1200; step++) {
    if (step > 0 && step % 120 === 0 && step <= 600) {
      for (let k = 0; k < 4; k++) sim.spawnPassenger(1, 0);
    }
    sim.step(0.1);
  }
  const allTopArrived = topPax.every(p => p.arriveTime !== null);
  assert.equal(allTopArrived, true, 'RF upper-floor passengers must not be starved by crowded lower floors');
  const maxTopWait = Math.max(...topPax.map(p => (p.boardTime ?? sim.time) - p.spawnTime));
  assert.ok(maxTopWait < 60, `collective-selective top-down sweep should board RF quickly (<60s), got ${maxTopWait.toFixed(1)}s`);

  // Part B: Call-time wait attribution across an hour boundary (18:55 call -> 19:05 completion)
  const schedSim = new simMod.ElevatorSimulation({
    aboveFloors: 10, basementFloors: 0, includeRooftop: false,
    elevatorCount: 1, emergencyElevatorCount: 0,
    scheduleEnabled: true, scheduleDays: 1, algorithm: 'LOOK'
  }, 77);
  // 07:00 = t=0 -> 18:55 = 11h55m = 42900s; 19:05 = 12h05m = 43500s
  const callSec = 11 * 3600 + 55 * 60;
  const doneSec = 12 * 3600 + 5 * 60;
  schedSim.time = doneSec;
  schedSim.currentSchedule = simMod.getScheduleStateAt(doneSec, 'office', schedSim.getTotalOccupants());
  schedSim.recordCompletion(420, 15, 0, false, callSec);
  const rep = schedSim.getScheduleReport();
  assert.equal(rep.hours[18].waitCount, 1, 'wait sample must be credited to call-origin hour (18h)');
  assert.equal(rep.hours[18].avgWait, 420, '18h avgWait must reflect the 420s wait from the 18:55 call');
  assert.equal(rep.hours[19].served, 1, 'throughput must be credited to completion hour (19h)');
  assert.equal(rep.hours[19].waitCount, 0, '19h waitCount must not be polluted by 18:55 call backlog');
  assert.equal(rep.hours[19].avgWait, 0, '19h avgWait must stay 0 when no calls originated in 19h');
});

function createMockRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    headers,
    body: null,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(code) { this.statusCode = code; return this; },
    json(obj) { this.body = obj; return this; },
    send(val) { this.body = val; return this; },
    end() { return this; }
  };
  return res;
}

for (const [name, relPath] of [['EXAONE proxy', '../api/exaone.js'], ['Gemini proxy', '../api/gemini.js']]) {
  test(`${name} enforces method, origin, API key, payload size, and rate limit`, async () => {
    const mod = await import(relPath);
    const handler = mod.default;
    const savedExaoneKey = process.env.EXAONE_API_KEY;
    const savedGeminiKey = process.env.GEMINI_API_KEY;
    delete process.env.EXAONE_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      // 1. Disallowed cross-origin -> 403
      const res403 = createMockRes();
      await handler({ method: 'POST', headers: { host: 'sim.vercel.app', origin: 'https://evil.example' }, body: {} }, res403);
      assert.equal(res403.statusCode, 403);

      // 2. OPTIONS preflight same-origin -> 204
      const res204 = createMockRes();
      await handler({ method: 'OPTIONS', headers: { host: 'sim.vercel.app', origin: 'https://sim.vercel.app' } }, res204);
      assert.equal(res204.statusCode, 204);

      // 3. GET -> 405
      const res405 = createMockRes();
      await handler({ method: 'GET', headers: { host: 'sim.vercel.app' } }, res405);
      assert.equal(res405.statusCode, 405);

      // 4. Missing API key -> 401
      const res401 = createMockRes();
      await handler({
        method: 'POST',
        headers: { host: 'sim.vercel.app', 'x-forwarded-for': `10.0.0.${name.length}` },
        body: { model: 'test' }
      }, res401);
      assert.equal(res401.statusCode, 401);

      // 5. Oversized payload (>64KB) -> 413
      const res413 = createMockRes();
      await handler({
        method: 'POST',
        headers: {
          host: 'sim.vercel.app',
          authorization: 'Bearer dummy-test-key',
          'x-goog-api-key': 'dummy-test-key',
          'x-forwarded-for': `10.0.1.${name.length}`
        },
        body: { pad: 'x'.repeat(70 * 1024) }
      }, res413);
      assert.equal(res413.statusCode, 413);

      // 6. Rate limit (>20 req/min/IP) -> 429 + Retry-After
      const ip = `10.0.2.${name.length}`;
      let lastRes;
      for (let i = 0; i < 21; i++) {
        lastRes = createMockRes();
        await handler({ method: 'POST', headers: { host: 'sim.vercel.app', 'x-forwarded-for': ip }, body: {} }, lastRes);
      }
      assert.equal(lastRes.statusCode, 429);
      assert.ok(Number(lastRes.headers['retry-after']) >= 1);
    } finally {
      if (savedExaoneKey !== undefined) process.env.EXAONE_API_KEY = savedExaoneKey;
      if (savedGeminiKey !== undefined) process.env.GEMINI_API_KEY = savedGeminiKey;
    }
  });
}

test('P95 wait percentile, Service Grade (A-D), schedule report P95/Grade, and event/stop log tagging work deterministically', () => {
  const sim = new simMod.ElevatorSimulation({
    aboveFloors: 15, basementFloors: 3, includeRooftop: true,
    elevatorCount: 4, emergencyElevatorCount: 1,
    arrivalRatePerMin: 36, algorithm: 'LOOK'
  }, 2026);
  sim.addLog('Manual passenger call test');
  for (let i = 0; i < 1800; i++) sim.step(0.1);

  const m = sim.getMetrics();
  assert.ok(m.served > 30, 'expected served passengers');
  assert.ok(m.p95Wait >= m.avgWait * 0.5 && m.p95Wait <= m.maxWait + 1e-6, `p95Wait (${m.p95Wait}) must be bounded by maxWait (${m.maxWait})`);
  assert.ok(['A', 'B', 'C', 'D'].includes(m.serviceGrade), `unexpected serviceGrade: ${m.serviceGrade}`);
  assert.ok(sim.waitSamples.length <= 2048, 'waitSamples reservoir must stay bounded at 2048');

  const stopLogs = sim.logs.filter(l => l.kind === 'stop');
  const eventLogs = sim.logs.filter(l => l.kind === 'event');
  assert.ok(stopLogs.length > 0, 'expected routine stop logs tagged with kind="stop"');
  assert.ok(eventLogs.some(l => l.msg.includes('Manual passenger call test')), 'expected dispatch/system logs tagged with kind="event"');

  // Verify schedule report includes p95Wait and serviceGrade and caps waitSamples <= 2048 over 4,000+ trips
  const dayRunner = simMod.createScheduleSim(sim.config, 1, 202612);
  while (!dayRunner.scheduleDone) dayRunner.stepFast(0.25);
  const rep = dayRunner.getScheduleReport();
  assert.equal(dayRunner.waitSamples.length, 2048);
  assert.ok(rep.p95Wait >= rep.avgWait * 0.8 && rep.p95Wait <= rep.maxWait + 1e-6, `schedule p95Wait (${rep.p95Wait}) should exceed or track avgWait (${rep.avgWait}) and stay <= maxWait (${rep.maxWait})`);
  assert.ok(['A', 'B', 'C', 'D'].includes(rep.serviceGrade));
});

