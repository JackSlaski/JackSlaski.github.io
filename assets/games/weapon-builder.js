// Weapon builder: the crafting system from Recoil Works, rebuilt for the web.
// The chassis, parts, and stat changes come from the game's own data tables, and run through the same
// calculation (slot by slot, in order, rounding the clip up). The range is a simpler 2D version.
// Eight parts are corrected here because their table entry contradicts their own description (e.g. adding 0.96
// fire rate instead of multiplying by it): Weighted, Precision, Ricochet, Dampening (launcher), Exhaust Port,
// Full Auto (launcher), Wide, and Siphon.
(() => {
  const root = document.querySelector('[data-game="weapon-builder"]');
  if (!root) return;

  // each part is [name, stat changes, description]. D damage, R range, F fire rate, L reload, A accuracy, S stability, C clip
  const CHASSIS = {
    Rifle: {
      about: "Time-tested chassis that shoots cased bullets.",
      base: { D: 8, R: 125, F: 12.5, L: 1.5, A: 80, S: 43, C: 50 },
      slots: {
        Stock: [
          ["Standard", "", "Baseline stock with no specialist strengths or weaknesses."],
          ["Dampening", "D*0.97 F*0.94 L+0.1 A+1 S+12", "Weighted stock that improves recoil control and stability, but slightly reduces damage output, firing speed, and reload speed."],
          ["Aluminium", "R*0.97 L*0.9 A+5 S-9", "Lightweight stock that improves reload speed and accuracy, but sacrifices stability and slightly reduces effective range."],
          ["Weighted", "D*0.98 F*0.96 L+0.2 A+2 S+16", "Heavy reinforced stock built for maximum weapon control, improving stability and accuracy at the cost of reload speed, firing speed, and handling weight."],
          ["Skeleton", "R*0.95 F*1.04 L*0.86 A-2 S-12", "Stripped lightweight stock that improves reload speed and firing responsiveness, but reduces precision, range, and stability."],
          ["Precision", "R*1.08 F*0.96 L+0.15 A+8 S-4", "Stabilised stock for deliberate ranged shots, improving range and accuracy while slightly slowing fire rate and reload speed."],
        ],
        Barrel: [
          ["Assault", "", "Standard all-round rifle barrel with balanced performance and no specialised trade-offs."],
          ["Light Assault", "D*0.82 R*0.75 F*1.35 A-4 S-5", "Shorter barrel that raises fire rate for close to medium range pressure, but lowers damage, range, accuracy, and stability."],
          ["Gatling", "D*0.7 R*0.82 F*1.75 L+0.2 A-12 S-14", "High-output barrel built for sustained rapid fire, sacrificing damage, range, accuracy, stability, and reload speed."],
          ["LMG", "D*1.3 R*1.1 F*0.75 L+0.25 A-5 S-10 C*1.2", "Heavy barrel for sustained fire, increasing damage, range, and magazine capacity at the cost of firing speed, reload speed, and handling."],
          ["Tight Scatter", "D*1.55 R=55 F*0.68 L+0.1 A-35 S-22 C*0.85", "Tight shotgun-style barrel that fires a controlled pellet spread, offering strong close-range damage with better reach than wider scatter variants."],
          ["Scatter", "D*1.75 R=38 F*0.35 L+0.15 A-55 S-30 C*0.75", "Shotgun-style barrel that splits each shot into a wide pellet spread, offering high close-range damage with poor range and control."],
          ["Wide Scatter", "D*1.9 R=26 F*0.48 L+0.2 A-70 S-38 C*0.7", "Extreme scatter barrel that fires a very wide pellet spread for heavy point-blank damage, but performs poorly at range."],
          ["Marksman", "D*1.35 R*1.85 F*0.35 L+0.15 A+8 S-8 C*0.75", "DMR-style barrel built for precise medium-to-long-range shots, increasing damage, range, and accuracy while heavily reducing fire rate."],
          ["Sniper", "D*1.75 R*3.2 F=2 L+0.25 A+7 S-18 C*0.35", "Long precision barrel designed for high-damage long-range shots, with low fire rate, reduced capacity, and weaker handling."],
        ],
        Trigger: [
          ["Full Auto", "", "Default automatic trigger that fires continuously while held, offering reliable sustained fire with no stat changes."],
          ["Semi Auto", "D*1.18 F*0.95 A+6 S+7", "Single-shot trigger that rewards deliberate fire with higher damage, accuracy, and stability."],
          ["2-Round Burst", "D*1.1 F*0.9 A+5 S+5", "Controlled burst trigger that fires two rounds per pull, improving damage and control while lowering sustained fire rate."],
          ["3-Round Burst", "D*1.06 F*0.86 A+4 S+3", "Burst trigger that fires three rounds per pull, offering controlled burst damage with reduced sustained fire rate."],
          ["Spooling", "D*0.85 F*1.05 L+0.25 A-5 S-10 C*1.1", "Spin-up trigger that ramps into sustained fire, trading immediate power, accuracy, and stability for extended firing pressure."],
        ],
        Magazine: [
          ["Standard", "", "Standard magazine with balanced capacity, reload speed, and handling."],
          ["Shell Loading", "D*1.15 R*0.92 F*0.75 L=0.25 A-2 S-4 C=15", "Individual shell-loading system that increases shot power but reduces capacity, fire rate, range, and handling."],
          ["Lightweight", "D*0.98 F*1.03 L*0.82 A+1 S+4 C*0.72", "Compact magazine that improves reload speed, firing responsiveness, and handling, but holds fewer rounds."],
          ["High Capacity", "D*0.92 L*1.35 A-2 S-5 C*1.6", "Extended magazine that greatly increases capacity, but adds weight, slows reloads, and slightly reduces damage and control."],
          ["Bolt Action", "D*1.75 R*1.15 F=1 L*0.4 A+10 S-8 C=1", "Single-shot loading system that greatly increases damage, range, and accuracy, but limits the weapon to one round at a time."],
        ],
        Payload: [
          ["Slug", "", "Standard direct-impact round with no elemental effect or stat trade-off."],
          ["Electric", "D*0.5 R*0.95 S-2", "Low-damage conductive round that chains electricity between nearby enemies."],
          ["Fire", "D*0.88 R*0.92 S-1", "Incendiary round that sacrifices direct power and range to ignite enemies over time."],
          ["Freeze", "D*0.78 F*0.95 S-1", "Cryogenic round that lowers direct damage and fire rate to slow or freeze enemies."],
          ["Ricochet", "D*0.8 R*0.65 A-3 S-2", "Deflected round that can bounce once from solid surfaces, trading damage, range, and control for angled shots."],
        ],
      },
    },
    Launcher: {
      about: "Heavy explosive weapon that fires large projectile shells.",
      base: { D: 60, R: 100, F: 1.35, L: 1.7, A: 78, S: 30, C: 1 },
      slots: {
        Stock: [
          ["Standard", "", "Baseline launcher stock with no specialist strengths or weaknesses."],
          ["Dampening", "D*0.96 F*0.93 L+0.1 A+1 S+12", "Weighted stock that improves recoil control and stability, but slightly reduces damage output, firing speed, and reload speed."],
          ["Aluminium", "R*0.96 L*0.88 A+5 S-9", "Lightweight stock that improves reload speed and accuracy, but sacrifices stability and slightly reduces effective range."],
          ["Exhaust Port", "D*0.93 F*0.9 L+0.25 A+3 S+20", "Heavy vented stock that greatly reduces recoil and improves sustained control, but lowers damage, firing speed, and reload responsiveness."],
        ],
        Barrel: [
          ["Cage", "", "Standard lightweight launcher cage with balanced performance and no specialised trade-offs."],
          ["Double Barrel", "D*0.82 F*0.95 L+0.35 A-1 S-5 C=2", "Two-rocket barrel that increases loaded firepower and reduces the need to reload after every shot, but lowers damage per rocket and slightly reduces control."],
          ["Triple Barrel", "D*0.72 F*0.9 L+0.65 A-2 S-8 C=3", "Three-rocket barrel designed for short supporting salvos, trading individual rocket damage, firing speed, reload speed, and handling for greater loaded capacity."],
          ["Quad Barrel", "D*0.64 F*0.85 L+0.95 A-3 S-11 C=4", "Four-rocket barrel built for sustained area pressure, offering a large loaded reserve at the cost of substantially weaker rockets and heavier handling."],
          ["Penta Barrel", "D*0.58 F*0.8 L+1.25 A-4 S-14 C=5", "Five-rocket barrel for prolonged support fire, greatly increasing capacity while reducing per-shot power, firing speed, reload speed, accuracy, and stability."],
          ["Hexa Barrel", "D*0.54 F*0.75 L+1.55 A-5 S-17 C=6", "Six-rocket barrel that provides the greatest area-denial capacity, but has the weakest individual rockets, slowest sustained handling, and longest reload."],
        ],
        Trigger: [
          ["Semi Auto", "", "Default launcher trigger that fires one rocket per press, offering reliable shot control and deliberate projectile placement with no specialised trade-offs."],
          ["Full Auto", "D*0.9 F*1.2 L+0.1 A-3 S-6", "Automatic trigger designed for sustained supporting fire, increasing firing speed at the cost of individual rocket damage, reload speed, accuracy, and stability."],
          ["2-Round Burst", "D*0.92 F*0.9 A+3 S+4", "Controlled trigger that launches two rockets per pull, providing immediate area pressure while reducing damage per rocket and sustained firing speed."],
          ["3-Round Burst", "D*0.84 F*0.84 A+2 S+2", "Each trigger press fires three shots."],
        ],
        Payload: [
          ["Slug", "", "Standard high-explosive payload with no elemental effect or stat trade-off."],
          ["Electric", "D*0.55 R*0.9 F*0.95 S-2", "Low-damage conductive payload that chains electricity between nearby enemies, extending the launcher's group-damage potential."],
          ["Fire", "D*0.78 R*0.92 S-1", "Incendiary payload that sacrifices immediate explosion damage and effective range to ignite enemies and apply damage over time."],
          ["Freeze", "D*0.65 R*0.95 F*0.92 S-1", "Cryogenic payload that greatly lowers direct damage and slightly reduces firing speed in exchange for slowing or freezing groups of enemies."],
        ],
        Propulsion: [
          ["Rocket", "", "Standard rocket propulsion that sends projectiles forward in a predictable straight line."],
          ["Lobbed", "D*0.95 R*0.85 A-3 S+2", "Arcing propulsion that allows rockets to travel over cover and reach protected areas, but reduces direct damage, range, and precision."],
          ["Super Slow", "D*1.35 R*0.9 F*0.85 L+0.2 A+2 S-4", "Very slow projectile that deals considerably more damage, but is easier to avoid and reduces firing speed, range, and reload responsiveness."],
          ["Turbo Rocket", "D*0.82 R*1.15 A+5 S-6", "High-velocity rocket that reaches distant targets quickly and more reliably, but sacrifices damage and recoil control."],
          ["Scuttle", "D*1.15 R*0.8 F*0.9 A-4 S-2", "Ground-crawling rocket that approaches enemies along surfaces, offering increased damage in exchange for reduced range, firing speed, and reliable placement."],
          ["Corkscrew", "D*1.05 R*0.9 A-10 S-4", "Spiralling rocket that follows an evasive corkscrew path, making its approach harder to predict but reducing range, accuracy, and stability."],
        ],
        Shell: [
          ["Impact", "", "Standard metal shell that uses the selected detonator without adding another specialist behaviour."],
          ["Bouncing", "D*0.9 R*0.9 A-3 S-2", "Rubberised shell that bounces once from a surface, enabling indirect attacks at the cost of damage, range, accuracy, and stability."],
          ["Sticky", "D*0.85 R*0.9 F*0.95 L+0.1 A-2 S-2", "Adhesive shell that sticks to surfaces and enemies, enabling traps and delayed attacks while reducing damage, range, firing speed, and handling."],
          ["Rebounding", "D*0.72 R*0.75 F*0.9 L+0.15 A-7 S-4", "Highly elastic shell that rebounds four times before becoming eligible to detonate, creating unpredictable indirect pressure with major damage and control penalties."],
        ],
        Detonator: [
          ["Contact", "", "Standard detonator that explodes when the shell completes its valid contact behaviour."],
          ["Proximity", "D*0.78 R*0.95", "Automatic detonator that explodes near an enemy, reducing the need for a direct hit but substantially lowering damage."],
          ["Timed", "D*0.92 R*0.95 L+0.1", "Delayed detonator that explodes three seconds after launch, supporting traps and area denial while reducing immediate combat effectiveness."],
          ["Manual", "D*0.9 F*0.95 L+0.15", "Remote detonator that allows the player to choose when the projectile explodes, enabling controlled airbursts and traps at the cost of damage and firing responsiveness."],
        ],
      },
    },
    Beam: {
      about: "High-tech chassis that shoots a continuous beam of energy.",
      base: { D: 2, R: 100, F: 35, L: 2.5, A: 95, S: 70, C: 150 },
      slots: {
        Stock: [
          ["Standard", "", "A balanced stock offering dependable accuracy and stability without specialising in any one area."],
          ["Anchor", "D*0.96 F*0.94 L+0.2 A+1 S+18", "A heavily reinforced stock that greatly improves beam stability during sustained fire, but reduces damage output, firing speed, and cooling responsiveness."],
          ["Precision", "R*1.15 F*0.93 L+0.1 A+5 S-8", "A carefully calibrated stock that improves accuracy and effective range, but lowers firing speed and provides less control during prolonged firing."],
          ["Lightweight", "D*0.95 R*0.95 F*1.06 L*0.84 A-3 S-14", "A stripped-back stock that improves firing responsiveness and allows cooling to begin sooner, but reduces range, accuracy, stability, and damage per tick."],
          ["Thermal", "D*0.98 F*0.96 L+0.3 A-2 S-5 C*1.3", "A heat-resistant stock that supports longer periods of continuous fire, but adds weight, delays cooling, and slightly reduces damage and beam control."],
        ],
        Emitter: [
          ["Standard", "", "A reliable general-purpose emitter with balanced damage, range, firing speed, and beam control."],
          ["Overcharged", "D*1.3 R*0.92 F*0.85 L+0.25 A-4 S-10 C*0.85", "Forces additional energy through the beam for greater damage per tick, but reduces range, firing speed, thermal capacity, cooling responsiveness, and beam control."],
          ["Long Range", "D*1.1 R*1.6 F*0.78 L+0.15 A+3 S-6 C*0.9", "Projects a concentrated beam over much greater distances, slightly increasing damage and accuracy while sacrificing firing speed, thermal capacity, cooling responsiveness, and sustained control."],
          ["Stabilised", "D*0.9 R*1.05 F*0.95 A+3 S+16", "Produces an exceptionally controlled beam with improved accuracy and stability, but lowers damage output and firing speed."],
          ["Efficient", "D*0.88 R*0.95 F*0.95 L*0.9 A+1 S+5 C*1.2", "Uses lower-energy output to support longer periods of continuous fire and faster cooling recovery, but reduces damage, range, and firing speed."],
        ],
        Regulator: [
          ["Continuous", "", "Standard regulator that maintains a consistent beam while the trigger is held, offering balanced damage output and heat consumption."],
          ["Accelerated", "D*0.8 R*0.95 F*1.35 L*0.9 A-2 S-8", "Processes energy into smaller damage ticks at a much faster rate, creating stronger immediate pressure but consuming heat more quickly and reducing range and beam control."],
          ["Heavy-Cycle", "D*1.5 R*1.05 F*0.6 L+0.3 A+2 S+6 C*0.75", "Releases slower, heavier damage ticks with improved precision and greater power per unit of heat, but reduces immediate damage output and lowers maximum heat capacity."],
          ["Burst", "D*1.35 L+0.15 A+2 S+3 C*0.9", "Divides continuous output into repeating high-power beam pulses, providing strong short windows of damage and improved control at the cost of lower sustained pressure and reduced heat capacity."],
          ["Escalating", "D*0.85 L+0.25 A-3 S-10 C*1.1", "Gradually increases beam power while firing continuously, beginning with weaker output and poor control before reaching its maximum damage after sustained use."],
        ],
        Lens: [
          ["Clear", "", "Projects a single uninterrupted beam directly towards the target with no additional behaviour."],
          ["Focused", "D*1.25 R*1.5 F*0.76 L+0.15 A+4 S+5 C*0.85", "Compresses the beam into a narrow, high-intensity stream with improved damage, range, accuracy, and stability, but lowers firing speed, delays cooling, and reduces heat capacity."],
          ["Wide", "D*0.84 R*0.72 F*0.96 L+0.1 A-10 S-7 C*0.9", "Expands the beam into a broader energy stream that is easier to keep on moving targets, but sacrifices damage, range, precision, stability, and heat efficiency."],
          ["Prism", "D*0.9 R*0.78 F*0.9 L+0.2 A-14 S-11 C*0.85", "Splits the primary beam into three weaker beams, providing wider coverage and improved close-range crowd pressure at the cost of range, accuracy, stability, and thermal efficiency."],
          ["Reflector", "D*0.9 R*0.88 F*0.95 L+0.15 A-3 S-5 C*0.95", "Allows the beam to reflect continuously from the surfaces it strikes, creating opportunities to attack around cover at the cost of direct damage, range, control, and cooling responsiveness."],
          ["Piercing", "D*0.86 R*1.1 F*0.82 L+0.2 A+1 S-6 C*0.82", "Maintains the beam after striking an enemy, allowing it to damage additional targets positioned behind them, but reduces damage output, firing speed, heat capacity, and sustained control."],
        ],
        Cooling: [
          ["Standard", "", "A balanced cooling assembly with dependable heat capacity, cooling delay, and recovery speed."],
          ["Expanded Sink", "F*0.95 L+0.5 S-3 C*1.35", "Adds a much larger thermal reserve for longer periods of uninterrupted firing, but increases cooling delay, adds weight, and slightly reduces firing speed and sustained control."],
          ["Rapid Vent", "D*0.95 R*0.95 F*0.95 L*0.65 A-1 S-5 C*0.75", "Uses aggressive venting channels to begin cooling sooner and remove heat very quickly, but substantially reduces thermal capacity and slightly weakens output and beam control."],
          ["Responsive Sink", "F*1.03 L*0.45 A+1 S+3 C*0.9", "Begins cooling after very short pauses, making it ideal for controlled bursts and frequent trigger releases, but removes heat slowly and carries a smaller thermal reserve."],
          ["Phase-Change", "F*0.9 L+1.25 A+1 S+5 C*0.85", "Holds heat during a lengthy stabilisation period before rapidly purging it through a phase-change coolant system, rewarding committed firing cycles but responding poorly to short pauses."],
        ],
        Payload: [
          ["Raw Energy", "", "Channels unmodified energy directly into the target, providing the highest reliable direct damage with no additional elemental effect."],
          ["Electric", "D*0.45 R*0.95 F*0.9 S-3 C*0.85", "Converts the beam into conductive energy that chains between nearby enemies, greatly improving group pressure at the cost of direct damage, firing speed, thermal capacity, and sustained control."],
          ["Fire", "D*0.72 R*0.92 F*0.92 L+0.1 S-2 C*0.9", "Converts the beam into incendiary energy that ignites targets and applies damage over time, sacrificing immediate damage, effective range, firing speed, cooling responsiveness, and thermal capacity."],
          ["Freeze", "D*0.58 R*0.95 F*0.88 L+0.15 A+1 S+2 C*0.85", "Converts the beam into cryogenic energy that slows or freezes targets under sustained exposure, heavily reducing direct damage, firing speed, and thermal capacity in exchange for reliable crowd control."],
          ["Siphon", "D*0.75 R*0.85 F*0.88 L+0.2 A-4 C*0.8", "Redirects a small portion of energy dealt to valid enemies back into the wielder, restoring health while substantially reducing damage, range, firing speed, thermal capacity, and sustained control."],
        ],
      },
    },
  };
  const STATS = { D: 'Damage', R: 'Range', F: 'Rate of fire', L: 'Reload time', A: 'Accuracy', S: 'Stability', C: 'Clip size' };
  const BEAM_NAMES = { L: 'Cooling delay', C: 'Heat capacity' };
  const PAYLOAD = { Slug: '#ffd9a0', 'Raw Energy': '#ff5a36', Electric: '#3fd8e6', Fire: '#ff8a2b', Freeze: '#9fd0ff', Ricochet: '#ffe14d', Siphon: '#7be495' };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- stats ----------
  const apply = (s, mods) => {
    const out = { ...s };
    for (const [, k, op, v] of mods.matchAll(/([DRFLASC])([*=+-])([\d.]+)/g)) {
      const n = Number(v);
      out[k] = op === '*' ? out[k] * n : op === '=' ? n : out[k] + (op === '-' ? -n : n);
      if (k === 'C') out.C = Math.ceil(out.C - 1e-9);
    }
    return out;
  };
  const stats = (chassis, build) => Object.entries(CHASSIS[chassis].slots).reduce((s, [slot, list]) => apply(s, list[build[slot]][1]), CHASSIS[chassis].base);
  const names = (chassis, build) => Object.fromEntries(Object.entries(CHASSIS[chassis].slots).map(([slot, list]) => [slot, list[build[slot]][0]]));
  const defaults = (chassis) => Object.fromEntries(Object.keys(CHASSIS[chassis].slots).map((s) => [s, 0]));
  // the best each stat can reach on a chassis, so the bars have a full mark
  const best = (chassis) => Object.values(CHASSIS[chassis].slots).reduce((top, list) => {
    const all = list.map((p) => Object.fromEntries(Object.keys(STATS).map((k) => [k, apply(top, p[1])[k]])));
    return Object.fromEntries(Object.keys(STATS).map((k) => [k, Math.max(...all.map((a) => a[k]))]));
  }, CHASSIS[chassis].base);
  const TOP = Object.fromEntries(Object.keys(CHASSIS).map((c) => [c, best(c)]));
  const show = (k, v) => k === 'A' || k === 'S' ? `${Math.max(0, v).toFixed(0)}%` : k === 'L' ? `${v.toFixed(2)}s` : k === 'C' ? String(v) : v.toFixed(k === 'R' ? 0 : 2);

  let chassis = 'Rifle', build = defaults('Rifle'), slot = 'Barrel';
  const saved = { Rifle: build };
  let now = stats(chassis, build), parts = names(chassis, build);

  // ---------- markup ----------
  root.innerHTML = `
    <div class="wb">
      <div class="wb__bar">
        <div class="wb__chassis" role="group" aria-label="Chassis">${Object.keys(CHASSIS).map((c) => `<button type="button" data-chassis="${c}">${c}</button>`).join('')}</div>
        <p class="wb__about" data-about></p>
        <div class="wb__tools"><button class="cave__chip" type="button" data-random>Random build</button><button class="cave__chip" type="button" data-reset>Reset</button></div>
      </div>
      <div class="wb__range" data-screen>
        <canvas tabindex="0" aria-label="Test range. Your weapon fires at four target dummies. Take control to aim with the pointer or the up and down arrows, and fire with Space."></canvas>
        <div class="wb__hud"><p><span data-ammoname>Clip</span><b data-ammo>50</b></p><p><span>DPS</span><b data-dps>0</b></p></div>
        <div class="wb__mode"><button class="wb__boom" type="button" data-boom hidden>Detonate</button><button class="wb__take" type="button" data-take></button></div>
      </div>
      <div class="wb__bench">
        <div class="wb__left">
          <div class="wb__slots" role="group" aria-label="Part slots" data-slots></div>
          <div class="wb__parts" role="group" aria-label="Parts" data-parts></div>
          <p class="wb__desc" data-desc aria-live="polite"></p>
        </div>
        <dl class="wb__stats" data-stats></dl>
      </div>
    </div>`;
  const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
  const cv = $('canvas'), cx = cv.getContext('2d');

  function renderStats(preview) {
    const next = preview !== undefined ? stats(chassis, { ...build, [slot]: preview }) : now;
    $('[data-stats]').innerHTML = Object.keys(STATS).map((k) => {
      const d = next[k] - now[k], moved = Math.abs(d) > 0.004, good = k === 'L' ? d < 0 : d > 0;
      const pc = (v) => Math.max(0, Math.min(100, (v / TOP[chassis][k]) * 100));
      const label = (chassis === 'Beam' && BEAM_NAMES[k]) || STATS[k];
      const diff = moved ? `<i class="${good ? 'is-up' : 'is-down'}">${d > 0 ? '+' : '−'}${show(k, Math.abs(d))}</i>` : '';
      return `<div class="wb__stat"><dt>${label}</dt><dd>${diff}<b>${show(k, next[k])}</b></dd><span class="wb__meter" aria-hidden="true"><span style="width:${pc(Math.min(now[k], next[k]))}%"></span><span class="${good ? 'is-up' : 'is-down'}" style="width:${moved ? Math.abs(pc(next[k]) - pc(now[k])) : 0}%"></span></span></div>`;
    }).join('');
  }
  const describe = (i) => { const p = CHASSIS[chassis].slots[slot][i]; $('[data-desc]').innerHTML = `<b>${p[0]}</b> ${p[2]}`; };
  function renderParts() {
    $('[data-parts]').innerHTML = CHASSIS[chassis].slots[slot].map((p, i) => `<button type="button" data-part="${i}" aria-pressed="${i === build[slot]}">${p[0]}</button>`).join('');
    describe(build[slot]);
  }
  function renderSlots() {
    $('[data-slots]').innerHTML = Object.keys(CHASSIS[chassis].slots).map((s) => `<button type="button" data-slot="${s}" aria-pressed="${s === slot}"><span>${s}</span><b>${parts[s]}</b></button>`).join('');
  }
  function update(all) {
    now = stats(chassis, build); parts = names(chassis, build);
    if (all) {
      $$('[data-chassis]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.chassis === chassis)));
      $('[data-about]').textContent = CHASSIS[chassis].about;
      $('[data-ammoname]').textContent = chassis === 'Beam' ? 'Heat' : 'Clip';
    }
    renderSlots(); renderParts(); renderStats(); rearm();
  }

  // ---------- test range: 200 metres, side on ----------
  const W = 960, H = 330, FLOOR = H - 26, PX = (W - 110) / 200, GUN = { x: 70, y: FLOOR - 62 };
  const LEDGE = { x: 400, y: 168, w: 190, h: 12 }, CRATE = { x: 648, y: FLOOR - 54, w: 46, h: 54 };
  const SOLID = [LEDGE, CRATE, { x: -50, y: FLOOR, w: W + 100, h: 80 }, { x: -50, y: -60, w: W + 100, h: 66 }, { x: W - 8, y: -50, w: 80, h: H + 100 }, { x: -80, y: -50, w: 80, h: H + 100 }];
  const HP = 120;
  let view = W, px = 1;   // phones see the first 125 metres, so it stays readable. px is one screen pixel in range units
  const dummy = (m, floor, sway) => ({ home: GUN.x + m * PX, x: GUN.x + m * PX, y: floor, sway, t: m, hp: HP, down: 0, burn: 0, burnDps: 0, cold: 0, flash: 0 });
  const targets = [dummy(38, FLOOR, 22), dummy(88, LEDGE.y, 14), dummy(112, LEDGE.y, 10), dummy(168, FLOOR, 26)];
  let shots = [], fx = [], log = [];
  let aim = -0.05, kick = 0, ammo = 50, cool = 0, reload = 0, queue = 0, spool = 0, held = false, pressed = false, manual = false, heat = 0, rest = 0, hot = false, beamOn = 0, beams = [], tick = 0, auto = 0;

  function rearm() { ammo = now.C; cool = reload = queue = spool = heat = rest = beamOn = tick = 0; hot = false; shots = []; beams = []; log = []; $('[data-boom]').hidden = parts.Detonator !== 'Manual'; if (!running) draw(); }

  const inBox = (b, x, y, r = 0) => x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r;
  const solidAt = (x, y) => SOLID.find((b) => inBox(b, x, y));
  const targetAt = (x, y, r = 0, skip) => targets.find((t) => !t.down && t !== skip && !(skip instanceof Set && skip.has(t)) && Math.abs(x - t.x) < 11 + r && y > t.y - 54 - r && y < t.y + r);
  const muzzle = () => { const l = gunLength(); return { x: GUN.x + Math.cos(aim - kick) * l, y: GUN.y + Math.sin(aim - kick) * l }; };
  const spread = () => ((100 - Math.max(0, now.A)) / 100) * 0.3 * (Math.random() - 0.5);

  function hurt(t, dmg, chained) {
    if (t.down || dmg <= 0) return;
    t.hp -= dmg; t.flash = 0.08; log.push([clock, dmg]);
    const last = fx.find((f) => f.kind === 'num' && f.t === t && f.age < 0.25);
    if (last) { last.v += dmg; last.age = 0; } else fx.push({ kind: 'num', t, x: t.x, y: t.y - 62, v: dmg, age: 0, life: 0.7 });
    if (!chained) {
      const p = parts.Payload;
      if (p === 'Fire') { t.burn = 2.5; t.burnDps = Math.max(t.burnDps, 6 + dmg * 0.15); }
      if (p === 'Freeze') t.cold = Math.min(3, t.cold + 0.35 + dmg / 40);
      if (p === 'Siphon') fx.push({ kind: 'heal', x: GUN.x - 8, y: GUN.y - 40, age: 0, life: 0.5 });
      if (p === 'Electric') for (const o of targets) if (o !== t && !o.down && Math.hypot(o.x - t.x, o.y - t.y) < 150) { fx.push({ kind: 'arc', a: t, b: o, age: 0, life: 0.14 }); hurt(o, dmg * 0.6, true); }
    }
    if (t.hp <= 0) { t.down = 1.3; t.burn = t.burnDps = t.cold = 0; }
  }
  function explode(s) {
    fx.push({ kind: 'boom', x: s.x, y: s.y, age: 0, life: 0.35 });
    for (const t of targets) { const d = Math.hypot(t.x - s.x, t.y - 27 - s.y); if (d < 88) hurt(t, now.D * (1 - 0.6 * (d / 88))); }
    s.dead = true;
  }

  function fire() {
    const m = muzzle(), launcher = chassis === 'Launcher', pellets = /Scatter/.test(parts.Barrel || '') ? 8 : 1;
    for (let i = 0; i < pellets; i++) {
      const a = aim - kick + spread(), p = parts.Propulsion;
      const v = !launcher ? 1500 : { Rocket: 460, Lobbed: 560, 'Super Slow': 170, 'Turbo Rocket': 980, Scuttle: 260, Corkscrew: 400 }[p];
      const up = p === 'Lobbed' ? 0.42 : 0;
      shots.push({ x: m.x, y: m.y, px: m.x, py: m.y, vx: Math.cos(a - up) * v, vy: Math.sin(a - up) * v, go: 0, age: 0, dmg: now.D / pellets, rocket: launcher, prop: p, hops: 0, phase: 0, rest: 0 });
    }
    fx.push({ kind: 'flash', x: m.x, y: m.y, age: 0, life: 0.05 });
    kick = Math.min(0.5, kick + ((100 - Math.max(0, now.S)) / 100) * (launcher ? 0.16 : now.F > 6 ? 0.028 : 0.09));
    ammo--;
  }

  function trigger(dt) {
    cool -= dt;
    if (reload > 0) {
      reload -= dt;
      if (reload <= 0) { if (parts.Magazine === 'Shell Loading' && ammo + 1 < now.C) { ammo++; reload = now.L; } else ammo = now.C; }
      if (!(parts.Magazine === 'Shell Loading' && pressed && ammo > 0)) return;
      reload = 0;
    }
    if (ammo <= 0) { reload = now.L; queue = 0; return; }
    const mode = parts.Trigger, n = mode[0] === '2' ? 2 : mode[0] === '3' ? 3 : 0;
    spool = held ? Math.min(1, spool + dt / 1.4) : Math.max(0, spool - dt * 1.5);
    if (cool > 0) return;
    if (queue > 0) { fire(); queue--; cool = queue ? 0.07 : n / now.F; return; }
    const want = mode === 'Full Auto' || mode === 'Spooling' ? held : pressed;
    if (!want) return;
    pressed = false;
    if (n) { queue = Math.min(n, ammo) - 1; fire(); cool = queue ? 0.07 : 1 / now.F; } else { fire(); cool = 1 / (now.F * (mode === 'Spooling' ? 0.3 + 0.7 * spool : 1)); }
  }

  function trace(x, y, a, left, hits, bounce) {
    const pts = [[x, y]], wide = parts.Lens === 'Wide' ? 12 : 1;
    let dx = Math.cos(a), dy = Math.sin(a);
    for (; left > 0; left -= 4) {
      const nx = x + dx * 4, ny = y + dy * 4, t = targetAt(nx, ny, wide, hits), b = solidAt(nx, ny);
      if (t) { hits.add(t); if (parts.Lens !== 'Piercing') { x = nx; y = ny; break; } }
      if (b) {
        if (!bounce--) break;
        pts.push([x, y]);
        if (inBox(b, x, ny)) dy = -dy; else dx = -dx;
        continue;
      }
      x = nx; y = ny;
    }
    pts.push([x, y]);
    return pts;
  }
  function beam(dt) {
    const rate = { 'Rapid Vent': 2.2, 'Responsive Sink': 0.55, 'Phase-Change': 3.5 }[parts.Cooling] || 1;
    beams = [];
    const pulse = parts.Regulator !== 'Burst' || clock % 0.6 < 0.38;
    if (held && !hot) {
      beamOn += dt; rest = 0;
      if (pulse) {
        const m = muzzle(), a = aim - kick + spread() * 0.25, fan = parts.Lens === 'Prism' ? [-0.09, 0, 0.09] : [0];
        const sets = fan.map((f) => { const hits = new Set(); beams.push(trace(m.x, m.y, a + f, now.R * PX, hits, parts.Lens === 'Reflector' ? 5 : 0)); return hits; });
        for (tick += dt * now.F; tick >= 1 && heat < now.C; tick--) {
          const grow = parts.Regulator === 'Escalating' ? 0.5 + Math.min(1.3, beamOn * 0.6) : 1;
          sets.forEach((hits) => hits.forEach((t) => hurt(t, now.D * grow * (fan.length > 1 ? 0.5 : 1))));
          heat++; kick = Math.min(0.2, kick + ((100 - Math.max(0, now.S)) / 100) * 0.012);
        }
        if (heat >= now.C) { hot = true; rest = 0; }
      }
    } else {
      beamOn = 0; rest += dt;
      if (rest > now.L) heat = Math.max(0, heat - now.C * rate * dt);
      if (hot && heat <= 0) hot = false;
    }
  }

  function moveShots(dt) {
    const shell = parts.Shell, det = parts.Detonator, far = now.R * PX;
    for (const s of shots) {
      s.age += dt;
      const ready = shell !== 'Rebounding' || s.hops >= 4;
      if (s.rocket && ready && det === 'Proximity' && s.age > 0.12 && targets.some((t) => !t.down && Math.hypot(t.x - s.x, t.y - 27 - s.y) < 52)) { explode(s); continue; }
      if (s.rocket && ((det === 'Timed' && s.age > 3) || s.age > 9)) { explode(s); continue; }
      if (s.stuck) { s.rest += dt; if (s.on) { s.x = s.on.x + s.ox; if (s.on.down) s.on = null; } if (det === 'Contact' && s.rest > 0.7) explode(s); continue; }
      const sp = Math.hypot(s.vx, s.vy), steps = Math.max(1, Math.ceil((sp * dt) / 7)), d = dt / steps;
      s.px = s.x; s.py = s.y;
      for (let i = 0; i < steps && !s.dead && !s.stuck; i++) {
        if (s.prop === 'Lobbed' || s.fall) s.vy += 620 * d;
        if (s.prop === 'Scuttle') {
          s.vy += 900 * d;
          if (s.vx > 0 && inBox(CRATE, s.x + 5, s.y) && s.y > CRATE.y) { s.y -= 260 * d; s.vy = 0; continue; }
        }
        let nx = s.x + s.vx * d, ny = s.y + s.vy * d;
        if (s.prop === 'Corkscrew') { s.phase += d * 13; const w = Math.cos(s.phase) * 200 * d, a = Math.atan2(s.vy, s.vx); nx -= Math.sin(a) * w; ny += Math.cos(a) * w; }
        s.go += Math.hypot(nx - s.x, ny - s.y);
        const t = targetAt(nx, ny, s.rocket ? 3 : 0), b = solidAt(nx, ny);
        if (!s.rocket) {
          if (t) { hurt(t, s.dmg * (s.go > far ? 0.5 : 1)); s.dead = true; } else if (b) {
            if (parts.Payload === 'Ricochet' && !s.hops++) { if (inBox(b, s.x, ny)) s.vy = -s.vy; else s.vx = -s.vx; } else { s.dead = true; fx.push({ kind: 'spark', x: s.x, y: s.y, age: 0, life: 0.12 }); }
          } else { s.x = nx; s.y = ny; if (s.go > far * 1.25) s.dead = true; }
          continue;
        }
        if (t && ready && shell !== 'Sticky' && det === 'Contact') { s.x = nx; s.y = ny; explode(s); continue; }
        if (t && shell === 'Sticky') { s.stuck = true; s.on = t; s.ox = nx - t.x; continue; }
        const limit = { Bouncing: 1, Rebounding: 4 }[shell] || 0;
        if (!t) s.last = null;
        else if (t !== s.last) {   // a shell that isn't ready to go off bounces back, or drops at their feet
          s.last = t;
          s.fall = true;
          if (s.hops++ < limit) { s.vx = -Math.sign(s.vx) * 14; s.vy = -110; } else s.vx = s.vy = 0;
          continue;
        }
        if (b) {
          const flat = inBox(b, s.x, ny);
          if (s.prop === 'Scuttle' && !s.fall && flat && s.vy > 0) { s.vy = 0; s.x += s.vx * d; if (solidAt(s.x, s.y)) s.x -= s.vx * d; continue; }
          if (s.hops < limit) { s.hops++; if (flat) s.vy = -s.vy * 0.85; else s.vx = -s.vx * 0.85; continue; }
          if (shell === 'Sticky') { s.stuck = true; continue; }
          if (det === 'Contact') { explode(s); continue; }
          if (flat && s.vy >= 0) s.stuck = true; else { s.vx = 0; s.vy = 0; s.fall = true; if (flat) s.y += 2; }
          continue;
        }
        s.x = nx; s.y = ny;
        if (s.go > far * 1.25 && s.prop !== 'Lobbed' && !s.fall) { s.fall = true; }
      }
    }
    shots = shots.filter((s) => !s.dead);
  }

  // on its own, the range aims at the closest dummy the weapon can reach
  function autopilot(dt) {
    const up = targets.filter((t) => !t.down && t.x < view), t = up.find((o) => o.x - GUN.x < now.R * PX) || up[0];
    held = !!t;
    if (!t) return;
    let a = Math.atan2(t.y - 30 - GUN.y, t.x - GUN.x);
    if (parts.Propulsion === 'Lobbed') {   // the angle that drops a 560 speed shell on the dummy, less the lob's own 0.42 lift
      const dx = t.x - GUN.x, up = GUN.y - t.y + 30, v = 560 ** 2, root2 = v * v - 620 * (620 * dx * dx + 2 * up * v);
      a = 0.42 - (root2 > 0 ? Math.atan((v - Math.sqrt(root2)) / (620 * dx)) : Math.PI / 4);
    }
    aim += (a + kick * 0.8 - aim) * Math.min(1, dt * 7);
    auto -= dt;
    if (auto <= 0 && chassis !== 'Beam') { pressed = true; auto = 0.12; }
    if (chassis === 'Beam' && heat > now.C * 0.96) held = true;
    if (parts.Detonator === 'Manual' && shots.some((s) => s.age > 0.3 && targets.some((o) => !o.down && Math.hypot(o.x - s.x, o.y - 27 - s.y) < 60) || s.age > 2.5)) detonate();
  }
  const detonate = () => { shots.forEach((s) => s.rocket && explode(s)); shots = []; };

  let clock = 0;
  function step(dt) {
    clock += dt;
    if (!manual) autopilot(dt);
    if (keyAim) aim = Math.max(-1.1, Math.min(0.5, aim + keyAim * dt * 0.9));
    if (chassis === 'Beam') beam(dt); else trigger(dt);
    if (!held) pressed = false;
    kick = Math.max(0, kick - dt * (0.25 + kick * 4));
    moveShots(dt);
    for (const t of targets) {
      t.flash -= dt;
      if (t.down) { t.down -= dt; if (t.down <= 0) { t.down = 0; t.hp = HP; } continue; }
      if (t.burn > 0) { t.burn -= dt; t.hp -= t.burnDps * dt; log.push([clock, t.burnDps * dt]); if (t.hp <= 0) { t.down = 1.3; t.burn = t.burnDps = 0; } }
      t.cold = Math.max(0, t.cold - dt * 0.5);
      t.t += dt * (t.cold > 0 ? 0.2 : 1);
      t.x = t.home + Math.sin(t.t * 0.9) * t.sway;
    }
    fx = fx.filter((f) => (f.age += dt) < f.life);
    log = log.filter((l) => clock - l[0] < 3);
  }

  // ---------- drawing ----------
  const BARREL = { Assault: 44, 'Light Assault': 30, Gatling: 46, LMG: 54, 'Tight Scatter': 40, Scatter: 36, 'Wide Scatter': 30, Marksman: 60, Sniper: 78 };
  const EMITTER = { Standard: 34, Overcharged: 34, 'Long Range': 52, Stabilised: 38, Efficient: 30 };
  const gunLength = () => 26 + (chassis === 'Rifle' ? BARREL[parts.Barrel] : chassis === 'Beam' ? EMITTER[parts.Emitter] : 46);
  function gun() {
    const box = (c, x, y, w, h) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); };
    const metal = '#8f99ab', dark = '#4a5468', body = '#d7dde8', glow = PAYLOAD[parts.Payload], l = gunLength();
    box('#222a38', GUN.x - 3, GUN.y + 4, 6, FLOOR - GUN.y - 4); box('#222a38', GUN.x - 20, FLOOR - 5, 40, 5);
    cx.save(); cx.translate(GUN.x, GUN.y); cx.rotate(aim - kick); cx.translate(-kick * 30, 0);
    const heavy = /Weighted|Dampening|Anchor|Exhaust|Thermal/.test(parts.Stock), thin = /Skeleton|Aluminium|Lightweight/.test(parts.Stock);
    if (thin) { cx.strokeStyle = metal; cx.lineWidth = 3; cx.strokeRect(-38, -5, 24, 12); } else box(dark, -40, -6, 28, heavy ? 18 : 13);
    if (parts.Stock === 'Precision') box(metal, -32, -11, 16, 4);
    box(body, -14, -8, 40, 16);
    box(dark, -4, 8, 7, 13);
    if (chassis === 'Rifle') {
      const mag = { 'High Capacity': 26, Lightweight: 12, 'Shell Loading': 0, 'Bolt Action': 0 }[parts.Magazine] ?? 19;
      if (mag) box(metal, 11, 8, 9, mag); else if (parts.Magazine === 'Shell Loading') for (let i = 0; i < 5; i++) box('#ff5a36', -10 + i * 7, -4, 4, 8); else box(metal, 2, -13, 12, 4);
      const n = parts.Barrel === 'Gatling' ? 3 : 1, fat = /Scatter/.test(parts.Barrel) ? 9 : parts.Barrel === 'LMG' ? 7 : 5;
      for (let i = 0; i < n; i++) box(metal, 26, n > 1 ? -8 + i * 6 : -fat / 2 - 1, l - 26, n > 1 ? 4 : fat);
      if (/Marksman|Sniper/.test(parts.Barrel)) { box(dark, 0, -17, 26, 6); box(metal, 6, -11, 4, 4); }
    } else if (chassis === 'Launcher') {
      const n = { 'Double Barrel': 2, 'Triple Barrel': 3, 'Quad Barrel': 4, 'Penta Barrel': 5, 'Hexa Barrel': 6 }[parts.Barrel] || 1, rows = n > 3 ? Math.ceil(n / 2) : n, th = n === 1 ? 16 : 24 / rows;
      for (let i = 0; i < rows; i++) { box(i % 2 ? dark : metal, 20, -12 + i * th + (n === 1 ? 4 : 0), l - 20, th - 1.5); }
    } else {
      box(dark, 26, -7, l - 26, 14);
      for (let x = 30; x < l - 4; x += 8) box(hot ? '#ff5a36' : metal, x, -10, 3, 20);
      const k = Math.min(1, heat / now.C); box('#0a0c11', -10, -4, 30, 5); box(k > 0.75 ? '#ff5a36' : '#e4ae39', -10, -4, 30 * k, 5);
    }
    box(glow, 18, 2, 6, 3); box(glow, l - 3, -3, 3, 5);
    cx.restore();
  }
  function draw() {
    cx.fillStyle = '#070a10'; cx.fillRect(0, 0, W, H);
    cx.font = `${Math.max(10, 9 * px)}px "JetBrains Mono", monospace`; cx.textAlign = 'center';
    for (let m = 25; m <= 175; m += 25) { const x = GUN.x + m * PX; cx.fillStyle = 'rgba(255,255,255,0.05)'; cx.fillRect(x, 6, 1, FLOOR - 6); cx.fillStyle = '#8f99ab'; cx.fillText(`${m}m`, x, H - 9); }
    cx.fillStyle = '#171d29'; cx.fillRect(0, FLOOR, W, 2); cx.fillRect(0, 0, W, 6); cx.fillRect(W - 8, 0, 8, FLOOR);
    for (const b of [LEDGE, CRATE]) { cx.fillStyle = '#222a38'; cx.fillRect(b.x, b.y, b.w, b.h); cx.fillStyle = '#3d4a63'; cx.fillRect(b.x, b.y, b.w, 2); }
    const rx = GUN.x + now.R * PX;
    if (rx < W - 20) { cx.strokeStyle = 'rgba(255,90,54,0.55)'; cx.lineWidth = 1; cx.setLineDash([5, 6]); cx.beginPath(); cx.moveTo(rx, 30); cx.lineTo(rx, FLOOR); cx.stroke(); cx.setLineDash([]); cx.fillStyle = '#ff8a6e'; cx.fillText('Range', rx, 22); }

    for (const t of targets) {
      if (t.down) { cx.fillStyle = '#222a38'; cx.fillRect(t.home - 20, t.y - 5, 40, 5); continue; }
      cx.fillStyle = t.flash > 0 ? '#ffffff' : t.cold > 0.6 ? '#9fd0ff' : t.burn > 0 ? '#ff9c52' : '#8f99ab';
      cx.beginPath(); cx.arc(t.x, t.y - 46, 8, 0, 7); cx.fill();
      cx.fillRect(t.x - 10, t.y - 36, 20, 22); cx.fillRect(t.x - 2, t.y - 14, 4, 14); cx.fillRect(t.x - 9, t.y - 3, 18, 3);
      cx.fillStyle = '#222a38'; cx.fillRect(t.x - 16, t.y - 62, 32, 3); cx.fillStyle = '#ff5a36'; cx.fillRect(t.x - 16, t.y - 62, 32 * Math.max(0, t.hp / HP), 3);
      if (t.burn > 0) for (let i = 0; i < 3; i++) { cx.fillStyle = i % 2 ? '#ffd166' : '#ff5a36'; cx.fillRect(t.x - 8 + i * 6, t.y - 40 - ((clock * 50 + i * 9) % 22), 3, 5); }
    }

    const col = PAYLOAD[parts.Payload];
    for (const s of shots) {
      if (s.rocket) {
        if (!s.stuck) { cx.strokeStyle = 'rgba(255,255,255,0.22)'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(s.x, s.y); cx.lineTo(s.x - s.vx * 0.06, s.y - s.vy * 0.06); cx.stroke(); }
        cx.fillStyle = s.stuck && Math.floor(s.age * 8) % 2 ? '#ffffff' : col; cx.beginPath(); cx.arc(s.x, s.y, 5, 0, 7); cx.fill();
      } else { cx.strokeStyle = col; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(s.px, s.py); cx.lineTo(s.x, s.y); cx.stroke(); }
    }
    for (const pts of beams) {
      const thick = parts.Lens === 'Wide' ? 16 : parts.Lens === 'Focused' ? 3 : 6;
      for (const [w, c, a] of [[thick * 2.4, col, 0.2], [thick, col, 0.9], [Math.max(1, thick / 3), '#ffffff', 0.9]]) { cx.globalAlpha = a; cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); pts.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y))); cx.stroke(); }
      cx.globalAlpha = 1;
    }
    for (const f of fx) {
      const k = 1 - f.age / f.life;
      cx.globalAlpha = Math.max(0, k);
      if (f.kind === 'boom') { cx.fillStyle = col; cx.beginPath(); cx.arc(f.x, f.y, 88 * (1 - k * k * 0.7), 0, 7); cx.globalAlpha = k * 0.35; cx.fill(); cx.globalAlpha = k; cx.strokeStyle = '#ffffff'; cx.lineWidth = 2; cx.stroke(); }
      if (f.kind === 'flash') { cx.fillStyle = '#ffffff'; cx.beginPath(); cx.arc(f.x, f.y, 6, 0, 7); cx.fill(); }
      if (f.kind === 'spark') { cx.fillStyle = col; cx.fillRect(f.x - 2, f.y - 2, 4, 4); }
      if (f.kind === 'heal') { cx.fillStyle = '#7be495'; cx.font = '600 14px Barlow, sans-serif'; cx.fillText('+', f.x, f.y - (1 - k) * 18); }
      if (f.kind === 'arc') { cx.strokeStyle = '#9ff4fb'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(f.a.x, f.a.y - 27); for (let i = 1; i < 5; i++) cx.lineTo(f.a.x + ((f.b.x - f.a.x) * i) / 5, f.a.y - 27 + ((f.b.y - f.a.y) * i) / 5 + (Math.random() - 0.5) * 22); cx.lineTo(f.b.x, f.b.y - 27); cx.stroke(); }
      if (f.kind === 'num') { cx.fillStyle = '#ffffff'; cx.font = `700 ${Math.max(17, 14 * px)}px "Barlow Condensed", sans-serif`; cx.fillText(f.v < 10 ? f.v.toFixed(1) : Math.round(f.v), f.t.x, f.y - 6 - (1 - k) * 16); }
      cx.globalAlpha = 1;
    }
    gun();
    const dps = log.reduce((n, l) => n + l[1], 0) / 3;
    $('[data-dps]').textContent = Math.round(dps);
    $('[data-ammo]').textContent = chassis === 'Beam' ? (hot ? 'Overheated' : `${Math.round((heat / now.C) * 100)}%`) : reload > 0 && parts.Magazine !== 'Shell Loading' ? 'Reloading' : `${ammo} / ${now.C}`;
  }

  // ---------- running ----------
  let running = false, last = 0, seen = false, started = !reduced, keyAim = 0;
  function frame(t) {
    if (!running) return;
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    step(dt); draw(); requestAnimationFrame(frame);
  }
  function run() {
    const on = seen && started && !document.hidden;
    if (on && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    if (!on) running = false;
  }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { threshold: 0.15 }).observe(cv);
  document.addEventListener('visibilitychange', run);
  function fit() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
    view = cv.clientWidth < 560 ? 600 : W; px = view / Math.max(1, cv.clientWidth);
    const k = cv.width / view; cx.setTransform(k, 0, 0, k, 0, 0); draw();
  }
  new ResizeObserver(fit).observe(cv);

  function control(on) {
    manual = on; held = pressed = false; started = true; keyAim = 0;
    root.classList.toggle('is-manual', on);
    $('[data-take]').textContent = on ? 'Auto-fire' : 'Take control';
    if (on) cv.focus({ preventScroll: true });
    run();
  }
  const point = (e) => { const r = cv.getBoundingClientRect(), k = view / r.width; aim = Math.max(-1.1, Math.min(0.5, Math.atan2((e.clientY - r.top) * k - GUN.y, Math.max(20, (e.clientX - r.left) * k - GUN.x)))); };
  cv.addEventListener('pointermove', (e) => manual && point(e));
  cv.addEventListener('pointerdown', (e) => { if (!manual) return; point(e); held = pressed = true; cv.setPointerCapture(e.pointerId); });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { if (manual) held = false; });
  cv.addEventListener('keydown', (e) => {
    if (!manual) return;
    if (e.key === ' ') { e.preventDefault(); if (!e.repeat) held = pressed = true; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); keyAim = e.key === 'ArrowUp' ? -1 : 1; }
    if (e.key.toLowerCase() === 'e' && parts.Detonator === 'Manual') detonate();
  });
  cv.addEventListener('keyup', (e) => { if (e.key === ' ') held = false; if (e.key.startsWith('Arrow')) keyAim = 0; });
  cv.addEventListener('blur', () => { if (manual) { held = false; keyAim = 0; } });

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.chassis) { saved[chassis] = build; chassis = d.chassis; build = saved[chassis] || defaults(chassis); slot = Object.keys(CHASSIS[chassis].slots)[1]; update(true); }
    if (d.slot) { slot = d.slot; renderSlots(); renderParts(); renderStats(); $(`[data-slot="${slot}"]`).focus({ preventScroll: true }); }
    if (d.part) { build = { ...build, [slot]: Number(d.part) }; update(); $(`[data-part="${d.part}"]`).focus({ preventScroll: true }); }
    if ('random' in d) { build = Object.fromEntries(Object.entries(CHASSIS[chassis].slots).map(([s, l]) => [s, Math.floor(Math.random() * l.length)])); update(); }
    if ('reset' in d) { build = defaults(chassis); update(); }
    if ('take' in d) control(!manual);
    if ('boom' in d) detonate();
  });
  // hover or focus a part to see what it would change before you fit it
  const peek = (e) => { const b = e.target.closest?.('[data-part]'); if (b) { const i = Number(b.dataset.part); renderStats(i); describe(i); } };
  const unpeek = (e) => { if (e.target.closest?.('[data-part]')) { renderStats(); describe(build[slot]); } };
  root.addEventListener('pointerover', (e) => e.pointerType === 'mouse' && peek(e));
  root.addEventListener('pointerout', (e) => e.pointerType === 'mouse' && unpeek(e));
  root.addEventListener('focusin', peek);
  root.addEventListener('focusout', unpeek);

  // two builds from the finished game, read off its own screens
  const check = (c, b, want) => { const s = stats(c, Object.fromEntries(Object.entries(CHASSIS[c].slots).map(([k, l]) => [k, l.findIndex((p) => p[0] === b[k])]))); for (const k in want) console.assert(Math.abs(s[k] - want[k]) < 0.0051, `${c} ${k}: ${s[k]}, game says ${want[k]}`); };
  check('Rifle', { Stock: 'Skeleton', Barrel: 'Marksman', Trigger: 'Full Auto', Magazine: 'High Capacity', Payload: 'Slug' }, { D: 9.94, R: 219.69, F: 4.55, L: 1.94, A: 84, S: 18, C: 61 });
  check('Beam', { Stock: 'Thermal', Emitter: 'Overcharged', Regulator: 'Heavy-Cycle', Lens: 'Focused', Cooling: 'Rapid Vent', Payload: 'Fire' }, { D: 3.27, R: 126.64, F: 11.38, L: 2.38, A: 94, S: 59 });

  update(true); control(false);
  if (reduced) { started = false; $('[data-take]').textContent = 'Start the range'; }
})();
